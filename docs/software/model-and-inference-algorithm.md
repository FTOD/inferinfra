---
title: "Layer 1: Model and Inference Algorithm"
description: How model authors use runnable programs to define an inference task, model computation, state, and generation procedure.
tags:
  - software
  - inference-stack
  - model-algorithm
last_reviewed: 2026-07-28
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 2
slug: /software/model-and-inference-algorithm/
---

# Layer 1: Model and Inference Algorithm {#layer-1-model-and-inference-algorithm}

## Summary {#summary}

Layer 1 answers: **given what data, which model and inference procedure should
run, and what result should they produce?**

For text generation, this is usually not just an abstract mathematical
specification. It is a set of runnable framework programs and model files. A
typical PyTorch and Hugging Face Transformers definition includes:

- a model class derived from `torch.nn.Module` or Transformers
  `PreTrainedModel`, whose `forward()` defines how tensors pass through
  embeddings, attention, multilayer perceptrons (MLPs), and the output
  projection;
- trained weights and a model configuration that records the layer count,
  hidden size, vocabulary size, and related architecture attributes;
- a tokenizer that defines conversion between text and token IDs;
- code that calls `model.generate()`, or an equivalent sampling, cache-update,
  and stopping loop;
- input shapes, valid token ranges, maximum context length, and quality checks.

A **runnable reference definition of model inference** can therefore first be
understood as **a Python program callable in PyTorch, plus the weights,
configuration, and tokenizer needed to run it**. It defines both the program's
final result and intermediate outputs such as logits and the key-value (KV)
cache from one model call.

JAX, TensorFlow, and PyTorch are machine learning frameworks at the same level
of abstraction. Each can represent tensor computation, model parameters, and
state, although their APIs and state organization differ. This page uses
PyTorch and Transformers as a concrete example; neither library is mandatory.

Layer 2 starts from this program and may capture a graph, functionalize or
serialize it, or translate it into an intermediate representation (IR). Layer 1
is not itself a compiler IR, kernel, or device binary.

## Inputs {#abstraction-boundary}

The rest of the page follows one concrete task. A program receives the prompt
`"The capital of France is"`, invokes a causal language model to generate more
tokens, and returns the continuation as text. `" Paris."` is an illustrative
possible result, not a claim that every checkpoint produces that answer.

### Task, data types, and quality requirements {#upstream-inputs}

The task definition already specifies both ends of the interface: the input is
prompt text and the output is model-generated continuation text. Turning that
task into a program interface also requires data types, shapes, and validity
constraints:

```text
external input:
  prompt: str

model input after tokenization:
  input_ids: int64 Tensor[B, S]
  constraints: 1 <= S <= context_limit and 0 <= each id < V

output of one model call:
  logits: float Tensor[B, S, V]
  past_key_values: logical cache that a later call can reuse

output of the complete generation program:
  generated_token_ids: int64 Tensor[B, T]
  generated_text: str
  constraint: 0 <= T <= max_new_tokens
```

These constraints define the **valid range** of a value—for example, every token
ID must belong to the vocabulary. They do not enumerate the actual tokens that
will arrive at runtime. Whether the model produces useful answers is evaluated
on a specified dataset with perplexity, exact match, or another task metric.

### Model weights and temporary state {#model-owned-state}

Model computation reads two categories of data with different lifetimes:

| Data | Example | Lifetime |
| --- | --- | --- |
| Trained model parameters | Embedding, attention, and MLP weights | Fixed by the checkpoint and usually shared across requests |
| Temporary state of one inference | The KV cache for the prefix already processed by one request | Starts empty, changes during prefill/decode, and is released or reused when the request ends |

Both are operands of `forward()`, but calling both “model state” hides an
important difference. Weights represent the trained model; the KV cache
represents how far one particular generation has progressed.

### Inference algorithm and invocation parameters {#layer-local-parameters}

The inference algorithm is ordinary framework and Python code. It calls the
tokenizer, repeatedly invokes model computation, uses framework tensor
functions to implement greedy selection, sampling, or search, and stops at an
end-of-sequence (EOS) token or a length condition.

The algorithm author also specifies which values a caller may supply. A program
might define `max_new_tokens: int`; if it supports sampling, it may also define
the meaning, valid range, and default of `temperature` and `top_p`. The author
defines the schema and meaning, while each invocation chooses, for example,
whether `max_new_tokens` is `16` or `32`.

### Concrete input example {#input-example}

The inputs to the running example are:

```text
model files:
  model_id + pinned revision
  config.json
  model weights
  tokenizer files

one invocation:
  prompt = "The capital of France is"
  max_new_tokens = 4

quality check:
  evaluation_dataset = a specified dataset version
  metric = a specified perplexity or task-accuracy metric
  acceptance_target = a threshold selected by the model designer
```

## Internal abstraction {#internal-abstraction}

Layer 1 represents the work as a **model program plus an inference-controller
program**. The two most common core interfaces are:

```text
model.forward(input_ids, attention_mask, past_key_values, use_cache)
    -> CausalLMOutputWithPast(logits, past_key_values)

generate(prompt, max_new_tokens)
    -> GenerateResult(token_ids, text)
```

`forward()` represents one model evaluation. `generate()` represents the
complete procedure that connects tokenization, repeated model evaluation,
next-token selection, and stopping.

### Concrete PyTorch and Transformers example {#abstraction-example}

When an author implements a new causal language model, its core model class
usually resembles the following. The omitted `decoder` must be completely
defined by PyTorch modules and tensor operations in the real model source.

```python
import torch
from transformers import PreTrainedModel
from transformers.modeling_outputs import CausalLMOutputWithPast

class MyCausalLM(PreTrainedModel):
    config_class = MyCausalLMConfig

    def __init__(self, config):
        super().__init__(config)
        self.decoder = MyDecoder(config)
        self.lm_head = torch.nn.Linear(
            config.hidden_size, config.vocab_size, bias=False
        )

    def forward(
        self,
        input_ids: torch.LongTensor,       # [B, S]
        attention_mask=None,              # [B, S]
        past_key_values=None,             # logical cache for preceding tokens
        use_cache: bool = True,
    ) -> CausalLMOutputWithPast:
        hidden, next_cache = self.decoder(
            input_ids=input_ids,
            attention_mask=attention_mask,
            past_key_values=past_key_values,
            use_cache=use_cache,
        )
        logits = self.lm_head(hidden)      # [B, S, V]
        return CausalLMOutputWithPast(
            logits=logits,
            past_key_values=next_cache,
        )
```

Once the model class, configuration, weights, and tokenizer exist, the
inference-algorithm author can write a short, complete generation program:

```python
from dataclasses import dataclass
import torch
from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    GenerationConfig,
)

@dataclass
class GenerateResult:
    token_ids: list[int]
    text: str

class TextGenerator:
    def __init__(self, model_id: str, revision: str):
        self.tokenizer = AutoTokenizer.from_pretrained(
            model_id, revision=revision
        )
        self.model = AutoModelForCausalLM.from_pretrained(
            model_id, revision=revision
        ).eval()

    @torch.inference_mode()
    def generate(self, prompt: str, max_new_tokens: int) -> GenerateResult:
        batch = self.tokenizer(prompt, return_tensors="pt")
        prompt_length = batch["input_ids"].shape[1]

        all_ids = self.model.generate(
            **batch,
            generation_config=GenerationConfig(
                do_sample=False,           # greedy decoding
                max_new_tokens=max_new_tokens,
                use_cache=True,
            ),
        )

        new_ids = all_ids[0, prompt_length:]
        return GenerateResult(
            token_ids=new_ids.tolist(),
            text=self.tokenizer.decode(new_ids, skip_special_tokens=True),
        )
```

This program places the earlier information in one concrete representation:

- `model_id` and a pinned `revision` select the model code, configuration,
  weights, and tokenizer;
- the tokenizer converts a `str` into `[B, S]` `input_ids`;
- the model's `forward()` defines how logits and the KV cache are produced;
- `GenerationConfig` and `generate()` define greedy decoding, cache use, and
  stopping;
- `GenerateResult` defines the token IDs and text returned to the caller.

An application author does not reimplement `forward()` for an architecture that
Transformers already supports; the library's model class provides it. The
designer of a new architecture must supply that implementation, its
configuration, and loadable weights.

## Optimizations and decisions {#optimization-targets}

This page does not expand on mathematical model optimization. It records only
decisions that change the inference-program contract:

- the model architecture and trained weights determine what `forward()`
  computes and the task quality it can attain;
- greedy decoding, sampling, beam search, and stopping rules determine how
  `generate()` converts logits into a result;
- algorithms such as speculative decoding change model-call order and state and
  must state whether their result is equivalent to the original algorithm;
  approximate methods such as early exit require new quality measurements.

The most useful information to expose to later system layers is tensor shape,
operation structure, KV-state growth, serial dependencies between decode steps,
and the permitted accuracy or quality approximations.

## Output contract {#downward-contract}

The core Layer-1 output handed to Layer 2 is the **runnable program** above,
together with the model files that give it complete meaning. A typical
directory might contain:

```text
model/
├── modeling_my_causal_lm.py   # MyCausalLM.forward()
├── configuration_my_causal_lm.py
├── config.json
├── model.safetensors          # trained weights
├── tokenizer.json
├── generation_config.json     # or the project's own generate.py
└── reference_tests/           # shape, behavior, and quality checks
```

As an interface, Layer 2 receives:

```text
TextGenerator.generate(
  prompt: str,
  max_new_tokens: int
) -> GenerateResult {
  token_ids: list[int],
  text: str
}
```

For the example invocation, a runtime result might be:

```text
GenerateResult(
  token_ids=[...],
  text=" Paris."
)
```

The program, weights, configuration, and tokenizer together form the complete
output. A checkpoint without model code does not say what computation interprets
its weights; a `forward()` function without the generation loop does not say
how logits become final text.

### Publishing to Hugging Face Hub {#publishing-to-hugging-face}

A Hugging Face model repository can store the weights, configuration,
tokenizer, generation configuration, model code, tests, and model card that
make up this Layer-1 definition. Uploading files makes the definition
versioned and shareable; following the Transformers conventions additionally
makes it loadable through `from_pretrained()`.

For an architecture already implemented in Transformers, the repository
usually does not need another copy of the model class: `config.json` identifies
the built-in implementation, while the repository supplies its weights and
other model-specific files. For a new architecture such as `MyCausalLM`, the
author registers the custom configuration and model class before pushing:

```python
MyCausalLMConfig.register_for_auto_class()
MyCausalLM.register_for_auto_class("AutoModelForCausalLM")

model.push_to_hub("my-org/my-causal-lm")
tokenizer.push_to_hub("my-org/my-causal-lm")
```

Transformers then records an AutoClass mapping in the configuration and copies
the required custom Python files into the model repository. A consumer can load
a pinned Hub revision with:

```python
model_id = "my-org/my-causal-lm"
revision = "<commit-hash>"

tokenizer = AutoTokenizer.from_pretrained(model_id, revision=revision)
model = AutoModelForCausalLM.from_pretrained(
    model_id,
    revision=revision,
    trust_remote_code=True,
)
```

`trust_remote_code=True` matters because loading this custom architecture
executes Python code supplied by the model repository; pinning a reviewed
commit prevents a later repository update from silently changing that code.
An arbitrary wrapper such as `TextGenerator` or `generate.py` may also be
uploaded, but `AutoModelForCausalLM` will not automatically call that wrapper.
Its callable interface and invocation instructions still need to be documented,
packaged by another library, or integrated into the consuming application.
Likewise, uploading a model does not by itself create a running inference
service.

[Layer 2](./framework-and-model-representation.md#layer-input-contract) receives
these Python objects, tensors, callable signatures, and constraints, then
represents them as a framework graph or IR that can be analyzed and transformed.

## Evaluation questions {#evaluation-questions}

- What are the external input and final result?
- Which tensors does `forward()` receive, retain, and return, and what are their
  dtypes, shapes, and valid ranges?
- Which tensors are trained weights shared across requests, and which are state
  updated during one inference?
- Which program implements sampling or search and stopping?
- Does the handoff include the model code, weights, configuration, tokenizer,
  and tests needed to reproduce the behavior?
- Which dynamic shapes, state growth, serial dependencies, and approximation
  boundaries must later layers see?

Canonical descriptions of individual architectures belong under
[Model Architectures](../models/index.md); workload-specific comparisons belong
under [Cross-Layer Analyses](../analyses/index.md).

## Related layers {#related-layers}

- Next: [Model Capture and Explicit Representation](./framework-and-model-representation.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- [PyTorch `torch.nn.Module` API](https://docs.pytorch.org/docs/stable/generated/torch.nn.Module.html).
- [Hugging Face Transformers: Customizing models](https://huggingface.co/docs/transformers/en/custom_models).
- [Hugging Face Hub: Uploading models](https://huggingface.co/docs/hub/en/models-uploading).
- [Hugging Face Transformers: Model outputs](https://huggingface.co/docs/transformers/main_classes/output).
- [Hugging Face Transformers: Text generation API](https://huggingface.co/docs/transformers/main_classes/text_generation).
- [Hugging Face Transformers: Loading custom models](https://huggingface.co/docs/transformers/en/models#custom-models).
- Vaswani et al., [“Attention Is All You Need”](https://proceedings.neurips.cc/paper_files/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html), NeurIPS 2017.
- Leviathan, Kalman, and Matias, [“Fast Inference from Transformers via Speculative Decoding”](https://proceedings.mlr.press/v202/leviathan23a.html), ICML 2023.

Sources and API links checked 2026-07-28.
