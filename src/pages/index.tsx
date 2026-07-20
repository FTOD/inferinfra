import type {ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';

import styles from './index.module.css';

type Layer = {
  number: string;
  title: string;
  shortTitle: string;
  description: string;
  to: string;
};

const layers: Layer[] = [
  {
    number: '01',
    title: 'Model Architectures',
    shortTitle: 'Model',
    description:
      'Structures, tensor shapes, context, precision, and communication requirements.',
    to: '/docs/models/',
  },
  {
    number: '02',
    title: 'Software Stack',
    shortTitle: 'Software',
    description:
      'Engines, compilers, kernels, schedulers, memory managers, and orchestration.',
    to: '/docs/software/',
  },
  {
    number: '03',
    title: 'Hardware Platforms',
    shortTitle: 'Hardware',
    description:
      'Compute formats, memory hierarchy, data movement, topology, and systems.',
    to: '/docs/hardware/',
  },
  {
    number: '04',
    title: 'Cross-Layer Analyses',
    shortTitle: 'Analysis',
    description:
      'Constraint-driven reasoning and measurements across the full inference stack.',
    to: '/docs/analyses/',
  },
];

function LayerDiagram(): ReactNode {
  return (
    <div className={styles.diagram} aria-label="Four connected layers of InferInfra">
      <div className={styles.diagramHeader}>
        <span>Inference system</span>
        <span className={styles.liveMarker}>cross-layer</span>
      </div>
      <div className={styles.diagramBody}>
        {layers.slice(0, 3).map((layer, index) => (
          <div className={styles.diagramRow} key={layer.shortTitle}>
            <span className={styles.diagramIndex}>0{index + 1}</span>
            <span className={styles.diagramLabel}>{layer.shortTitle}</span>
            <span className={styles.diagramSignal} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </div>
        ))}
        <div className={clsx(styles.diagramRow, styles.analysisRow)}>
          <span className={styles.diagramIndex}>04</span>
          <span className={styles.diagramLabel}>Constraint</span>
          <span className={styles.diagramOutcome}>trade-offs</span>
        </div>
      </div>
      <div className={styles.diagramFooter}>
        <span>latency</span>
        <span>throughput</span>
        <span>memory</span>
        <span>power</span>
      </div>
    </div>
  );
}

function HomePage(): ReactNode {
  return (
    <Layout
      title="AI inference systems, across the stack"
      description="A research-oriented field guide connecting model architectures, inference software, hardware platforms, and deployment constraints."
    >
      <main>
        <header className={styles.hero}>
          <div className={clsx('container', styles.heroGrid)}>
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}>AI inference, end to end</p>
              <Heading as="h1" className={styles.heroTitle}>
                Understand the whole inference stack.
              </Heading>
              <p className={styles.heroSubtitle}>
                A living field guide to the model structures, software mappings,
                hardware properties, and constraints that determine inference
                behavior.
              </p>
              <div className={styles.heroActions}>
                <Link className={styles.primaryAction} to="/docs/">
                  Enter the field guide
                  <span aria-hidden="true">→</span>
                </Link>
                <Link
                  className={styles.secondaryAction}
                  href="https://github.com/FTOD/inferinfra"
                >
                  View source
                </Link>
              </div>
            </div>
            <LayerDiagram />
          </div>
        </header>

        <section className={styles.layersSection}>
          <div className="container">
            <div className={styles.sectionHeading}>
              <p className={styles.eyebrow}>One knowledge graph</p>
              <Heading as="h2">Four views of the same system</Heading>
              <p>
                Reference pages establish the parts. Analyses explain what happens
                when those parts meet a real workload and objective.
              </p>
            </div>
            <div className={styles.layerGrid}>
              {layers.map((layer) => (
                <Link className={styles.layerCard} to={layer.to} key={layer.title}>
                  <span className={styles.cardNumber}>{layer.number}</span>
                  <Heading as="h3">{layer.title}</Heading>
                  <p>{layer.description}</p>
                  <span className={styles.cardLink}>
                    Explore section <span aria-hidden="true">↗</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.questionSection}>
          <div className={clsx('container', styles.questionGrid)}>
            <div>
              <p className={styles.eyebrow}>The organizing principle</p>
              <Heading as="h2">Start with the constraint.</Heading>
            </div>
            <div className={styles.questionCopy}>
              <p>
                “Best” has no useful meaning without a workload. InferInfra scopes
                conclusions by latency, throughput, memory, power, topology, cost,
                determinism, and deployment conditions.
              </p>
              <p>
                The result is a guide for reasoning about systems—not a product
                leaderboard or a collection of context-free peak numbers.
              </p>
            </div>
          </div>
        </section>
      </main>
    </Layout>
  );
}

export default HomePage;

