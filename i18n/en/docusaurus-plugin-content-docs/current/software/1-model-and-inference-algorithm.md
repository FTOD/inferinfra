---
title: "Layer 1: Model, Inference Algorithm, and Normalized Representation"
description: How a task becomes a runnable model and inference program, then a normalized model package for serving, execution, and compilation.
tags:
  - software
  - inference-stack
  - model-algorithm
  - model-representation
last_reviewed: 2026-07-29
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 2
slug: /software/model-and-inference-algorithm/
---

# Layer 1: Model, Inference Algorithm, and Normalized Representation {#layer-1-model-and-inference-algorithm}

## Summary {#summary}

Layer 1 answers: **given what data, which model and inference procedure should
run, what result should they produce, and how is that definition handed to the
rest of the inference stack?**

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

The same layer then normalizes the parts that Serving, an Execution Engine, or
a Compiler must use. It selects deployment Entry Points such as `forward`,
`prefill`, and `decode`, and makes their Signature, State roles, supported Shape
domain, and Operator semantics explicit. The output is one logical
**Model Package**, which may retain the runnable Framework program and may also
contain an exported Artifact such as a PyTorch `ExportedProgram`, ONNX Model,
TensorFlow SavedModel, or StableHLO Module.

JAX, TensorFlow, and PyTorch are machine learning frameworks at the same level
of abstraction. Each can represent tensor computation, model parameters, and
state, although their APIs and state organization differ. This page uses
PyTorch and Transformers as a concrete example; neither library is mandatory.

Capture and Export are therefore internal steps of Layer 1, not a separate
top-level layer. Target-dependent Fusion, Bufferization, Kernel Scheduling, and
Code Generation remain responsibilities of
[Graph/Tensor Compilation](./4-graph-tensor-compilation-and-optimization.md).

## What Layer 1 receives {#abstraction-boundary}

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

### Authoring, inference, and normalization choices {#layer-local-parameters}

The inference algorithm is ordinary framework and Python code. It calls the
tokenizer, repeatedly invokes model computation, uses framework tensor
functions to implement greedy selection, sampling, or search, and stops at an
end-of-sequence (EOS) token or a length condition.

The algorithm author also specifies which values a caller may supply. A program
might define `max_new_tokens: int`; if it supports sampling, it may also define
the meaning, valid range, and default of `temperature` and `top_p`. The author
defines the schema and meaning, while each invocation chooses, for example,
whether `max_new_tokens` is `16` or `32`.

Layer-local normalization choices select the deployment Entry Points, Capture
examples, Dynamic Shape declarations, target Operator Set or IR Dialect,
Decomposition policy, and validation tolerances. These choices determine which
parts of the runnable program become explicit in the Model Package; they are not
model weights or per-request generation parameters.

### Running example {#input-example}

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

normalization choices:
  deployment entrypoints = generate, decode
  decode batch B = 1..8
  decode cache length T = 1..context_limit-1
  exported representation = optional ExportedProgram/ONNX/StableHLO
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

### Normalizing deployment Entry Points {#normalizing-model-output}

The runnable program is the semantic source of truth, but later components
should not need to rediscover its interface by executing arbitrary Python.
Layer 1 therefore selects the parts that cross the model boundary and writes
their roles and validity conditions explicitly.

For the running example, `TextGenerator.generate()` remains the complete
reference behavior, while a one-token `decode` call is selected as a
deployment Entry Point:

```text
source program:
  generate(prompt, max_new_tokens) -> GenerateResult
  model.forward(input_ids, positions, kv_cache, use_cache=True)
      -> (logits, kv_cache_next)

normalized deployment entrypoint:
  decode(
    token_ids: i64[B,1],
    positions: i64[B],
    kv_cache: request_state f16[B,L,2,H,T,D]
  ) -> (
    logits: f16[B,V],
    kv_cache_next: updated_request_state
  )
  constraints: 1 <= B <= 8, 1 <= T < context_limit

outside this entrypoint:
  tokenizer
  Python sampling and stopping loop
```

In PyTorch, an author can use `torch.export` to turn the selected Module and
declared Shape domain into an `ExportedProgram`:

```python
batch = torch.export.Dim("batch", min=1, max=8)
cache_length = torch.export.Dim(
    "cache_length", min=1, max=context_limit - 1
)

exported_decode = torch.export.export(
    decode_module,
    args=(example_token_ids, example_positions, example_kv_cache),
    dynamic_shapes={
        "token_ids": {0: batch},
        "positions": {0: batch},
        "kv_cache": {0: batch, 4: cache_length},
    },
)
```

The example Tensor values provide one execution used during Capture. The
`torch.export.Dim` declarations, not those example values alone, define the
other Shapes promised by the exported program.

Capture runs or symbolically evaluates the selected Callable and records the
Tensor Operations it encounters. This process is commonly called **Tracing**.
It does not copy arbitrary Python syntax into the Graph:

| Source behavior encountered during Export | Normalized result |
| --- | --- |
| Supported Tensor Operation | An Operator and its data dependencies |
| Supported data-dependent condition or loop | Explicit IR Control Flow |
| Python value fixed by Export configuration | The selected value or branch |
| Assumption valid only for some Shapes/values | A Guard/Constraint or Specialized Artifact |
| Behavior that the representation cannot express | A narrower Entry Point, source rewrite, or Export failure |

For example, exporting with `use_cache=True` may keep only the cache-updating
path and make that choice part of the Artifact's valid domain. If a dynamic
branch cannot be represented, the author must use a supported Control-flow
Operation or narrow the exported boundary.

The normalized computation can be summarized as format-neutral pseudo-IR:

```text
graph decode(
    %weights:    parameter ModelWeights,
    %token_ids:  user_input i64[B,1],
    %positions:  user_input i64[B],
    %kv_cache:   request_state f16[B,L,2,H,T,D])
  constraints: 1 <= B <= 8, 1 <= T < context_limit
  %hidden       = embedding(%weights.embedding, %token_ids)
  %q, %k, %v    = project_qkv(%weights.attention, %hidden)
  %context      = attention(%q, %k, %v, %kv_cache, %positions)
  %cache_next   = cache_update(%kv_cache, %k, %v, %positions)
  %logits       = output_projection(%weights, %context)
  return user_output %logits, updated_state %cache_next
```

This representation identifies the selected Entry Point, packaged weights,
caller data, request-scoped State transition, dependencies, and valid Shape
domain. It still does not select an Attention Kernel, physical KV layout, or
Buffer schedule.

Common normalized forms expose different subsets of this contract:

| Form | What it normally carries |
| --- | --- |
| PyTorch `ExportedProgram` | ATen/FX Graph, Graph Signature, lifted Parameters/Buffers, Constants, and Shape Constraints |
| TensorFlow SavedModel | Serialized Functions/Signatures and tracked State |
| ONNX Model | Versioned portable Graph, typed inputs/outputs, Initializers, Opset imports, and Metadata |
| StableHLO Module | Typed high-level Tensor Operations in a stable Framework-to-Compiler Dialect |

ONNX is a typical normalized model representation. StableHLO is a
Framework-to-Compiler handoff: producing the StableHLO Module belongs here,
while target-dependent Fusion, Lowering, Bufferization, and Code Generation
belong to the compilation layer.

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

Normalization adds several representation decisions: which Entry Points to
export, which Shape domain to promise, whether State mutation becomes explicit
value flow, whether a high-level Operator such as Attention is preserved or
decomposed, and how source/export equivalence is validated. Their objective is
semantic fidelity and a useful handoff—not target-specific Kernel performance.

## Output contract {#downward-contract}

Layer 1 returns a **normalized Model Package**: the runnable semantic definition
plus the explicit interfaces and optional IR needed by actual downstream
components. A typical directory might contain:

```text
model/
├── modeling_my_causal_lm.py   # MyCausalLM.forward()
├── configuration_my_causal_lm.py
├── config.json
├── model.safetensors          # trained weights
├── tokenizer.json
├── generation_config.json     # or the project's own generate.py
├── exported/
│   ├── decode.pt2             # optional ExportedProgram
│   └── decode.onnx            # optional interchange form
└── reference_tests/           # shape, behavior, and quality checks
```

The logical content is:

```text
ModelPackage {
  task_contract: external input/output meaning and quality criteria
  reference_program: model.forward() + generation procedure
  model_state: weights, constants, and configuration
  preprocessing: tokenizer and required postprocessing
  entrypoints: generate, prefill, decode
  signatures: argument/result roles, dtypes, Shapes, and State transitions
  validity: Constraints and Guards for each representation
  representations: optional ExportedProgram, SavedModel, ONNX, or StableHLO
  validation: reference behavior, boundary, and quality tests
}
```

No single physical format must contain every field. A Hugging Face repository
may carry the source-facing package, while an ONNX file or StableHLO Module
carries an inspectable deployment Entry Point. They belong to one Layer-1
handoff because they describe the same model and must remain semantically
consistent.

### Callable view for Serving and execution {#callable-contract}

Serving and the Execution Engine need named Entry Points, their purpose,
argument/result structure, supported Shape domain, State ownership and update
rules, preprocessing/postprocessing, and expected failure outside the valid
domain. For the full reference interface:

```text
TextGenerator.generate(
  prompt: str,
  max_new_tokens: int
) -> GenerateResult {token_ids: list[int], text: str}
```

For the running invocation, an illustrative result is
`GenerateResult(token_ids=[...], text=" Paris.")`.

### Inspectable view for Compilation {#compiler-contract}

The Compiler needs the selected Graph/Region dependencies, versioned Operator
semantics, typed values, Constants, Shape symbols and Guards, Parameter/Buffer
bindings, explicit State updates, and relevant Effect, Quantization, Sparsity,
Layout, or Sharding Metadata. The normalized `decode` Graph above is this view
of the same model.

A Checkpoint without model code or an agreed IR does not say what computation
interprets its weights. A `forward()` implementation without the inference
procedure does not say how logits become final text. An exported Graph without
its valid Shape/State domain does not say when later components may safely use
it.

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

## Evaluation questions {#evaluation-questions}

- What are the external input and final result?
- Which tensors does `forward()` receive, retain, and return, and what are their
  dtypes, shapes, and valid ranges?
- Which tensors are trained weights shared across requests, and which are state
  updated during one inference?
- Which program implements sampling or search and stopping?
- Does the handoff include the model code, weights, configuration, tokenizer,
  and tests needed to reproduce the behavior?
- Which Entry Points are normalized for Serving, Execution, or Compilation?
- Does each exported representation state its Signature, State roles, valid
  Shape domain, Guards, and Operator/Dialect versions?
- Has Source/Export equivalence been checked beyond the Capture examples?
- Which dynamic shapes, state growth, serial dependencies, and approximation
  boundaries must later layers see?

Canonical descriptions of individual architectures belong under
[Model Architectures](../models/index.md); workload-specific comparisons belong
under [Cross-Layer Analyses](../analyses/index.md).

## Related layers {#related-layers}

- Next: [Inference Serving and Request Scheduling](./2-inference-serving-and-request-scheduling.md)
- Compilation consumer: [Graph/Tensor Compilation and Optimization](./4-graph-tensor-compilation-and-optimization.md)
- Overview: [Software Stack](./index.md)
- Terminology: [English–Chinese Terminology](../terminology.md)

## Sources {#sources}

- [PyTorch `torch.nn.Module` API](https://docs.pytorch.org/docs/stable/generated/torch.nn.Module.html).
- [Hugging Face Transformers: Customizing models](https://huggingface.co/docs/transformers/en/custom_models).
- [Hugging Face Hub: Uploading models](https://huggingface.co/docs/hub/en/models-uploading).
- [Hugging Face Transformers: Model outputs](https://huggingface.co/docs/transformers/main_classes/output).
- [Hugging Face Transformers: Text generation API](https://huggingface.co/docs/transformers/main_classes/text_generation).
- [Hugging Face Transformers: Loading custom models](https://huggingface.co/docs/transformers/en/models#custom-models).
- [`torch.export` overview](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export.html).
- [`torch.export` programming model](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export/programming_model.html).
- [ONNX intermediate representation specification](https://onnx.ai/onnx/repo-docs/IR.html).
- [StableHLO overview and specification](https://openxla.org/stablehlo).
- [TensorFlow SavedModel guide](https://www.tensorflow.org/guide/saved_model).
- Vaswani et al., [“Attention Is All You Need”](https://proceedings.neurips.cc/paper_files/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html), NeurIPS 2017.
- Leviathan, Kalman, and Matias, [“Fast Inference from Transformers via Speculative Decoding”](https://proceedings.mlr.press/v202/leviathan23a.html), ICML 2023.

Sources and API links checked 2026-07-29.
