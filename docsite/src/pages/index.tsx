import type {ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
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

function getLayers(): Layer[] {
  return [
    {
      number: '01',
      title: translate({
        id: 'homepage.layer.models.title',
        message: 'Model Architectures',
        description: 'Title of the model architectures section on the homepage',
      }),
      shortTitle: translate({
        id: 'homepage.layer.models.shortTitle',
        message: 'Model',
        description: 'Short model layer label in the homepage diagram',
      }),
      description: translate({
        id: 'homepage.layer.models.description',
        message:
          'Structures, tensor shapes, context, precision, and communication requirements.',
        description: 'Description of the model architectures section',
      }),
      to: '/docs/models/',
    },
    {
      number: '02',
      title: translate({
        id: 'homepage.layer.software.title',
        message: 'Software Stack',
        description: 'Title of the software stack section on the homepage',
      }),
      shortTitle: translate({
        id: 'homepage.layer.software.shortTitle',
        message: 'Software',
        description: 'Short software layer label in the homepage diagram',
      }),
      description: translate({
        id: 'homepage.layer.software.description',
        message:
          'Engines, compilers, kernels, schedulers, memory managers, and orchestration.',
        description: 'Description of the software stack section',
      }),
      to: '/docs/software/',
    },
    {
      number: '03',
      title: translate({
        id: 'homepage.layer.hardware.title',
        message: 'Hardware Platforms',
        description: 'Title of the hardware platforms section on the homepage',
      }),
      shortTitle: translate({
        id: 'homepage.layer.hardware.shortTitle',
        message: 'Hardware',
        description: 'Short hardware layer label in the homepage diagram',
      }),
      description: translate({
        id: 'homepage.layer.hardware.description',
        message:
          'Compute formats, memory hierarchy, data movement, topology, and systems.',
        description: 'Description of the hardware platforms section',
      }),
      to: '/docs/hardware/',
    },
    {
      number: '04',
      title: translate({
        id: 'homepage.layer.analyses.title',
        message: 'Cross-Layer Analyses',
        description: 'Title of the cross-layer analyses section on the homepage',
      }),
      shortTitle: translate({
        id: 'homepage.layer.analyses.shortTitle',
        message: 'Analysis',
        description: 'Short analysis layer label in the homepage diagram',
      }),
      description: translate({
        id: 'homepage.layer.analyses.description',
        message:
          'Constraint-driven reasoning and measurements across the full inference stack.',
        description: 'Description of the cross-layer analyses section',
      }),
      to: '/docs/analyses/',
    },
  ];
}

function LayerDiagram({layers}: {layers: Layer[]}): ReactNode {
  return (
    <div
      className={styles.diagram}
      aria-label={translate({
        id: 'homepage.diagram.ariaLabel',
        message: 'Four connected layers of InferInfra',
        description: 'Accessible label for the homepage stack diagram',
      })}
    >
      <div className={styles.diagramHeader}>
        <span>
          <Translate id="homepage.diagram.title">Inference system</Translate>
        </span>
        <span className={styles.liveMarker}>
          <Translate id="homepage.diagram.crossLayer">cross-layer</Translate>
        </span>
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
          <span className={styles.diagramLabel}>
            <Translate id="homepage.diagram.constraint">Constraint</Translate>
          </span>
          <span className={styles.diagramOutcome}>
            <Translate id="homepage.diagram.tradeoffs">trade-offs</Translate>
          </span>
        </div>
      </div>
      <div className={styles.diagramFooter}>
        <span>
          <Translate id="homepage.diagram.latency">latency</Translate>
        </span>
        <span>
          <Translate id="homepage.diagram.throughput">throughput</Translate>
        </span>
        <span>
          <Translate id="homepage.diagram.memory">memory</Translate>
        </span>
        <span>
          <Translate id="homepage.diagram.power">power</Translate>
        </span>
      </div>
    </div>
  );
}

function HomePage(): ReactNode {
  const layers = getLayers();

  return (
    <Layout
      title={translate({
        id: 'homepage.meta.title',
        message: 'AI inference systems, across the stack',
        description: 'Homepage browser title',
      })}
      description={translate({
        id: 'homepage.meta.description',
        message:
          'A research-oriented field guide connecting model architectures, inference software, hardware platforms, and deployment constraints.',
        description: 'Homepage metadata description',
      })}
    >
      <main>
        <header className={styles.hero}>
          <div className={clsx('container', styles.heroGrid)}>
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}>
                <Translate id="homepage.hero.eyebrow">
                  AI inference, end to end
                </Translate>
              </p>
              <Heading as="h1" className={styles.heroTitle}>
                <Translate id="homepage.hero.title">
                  Understand the whole inference stack.
                </Translate>
              </Heading>
              <p className={styles.heroSubtitle}>
                <Translate id="homepage.hero.subtitle">
                  A living field guide to the model structures, software mappings,
                  hardware properties, and constraints that determine inference
                  behavior.
                </Translate>
              </p>
              <div className={styles.heroActions}>
                <Link className={styles.primaryAction} to="/docs/">
                  <Translate id="homepage.hero.primaryAction">
                    Enter the field guide
                  </Translate>
                  <span aria-hidden="true">→</span>
                </Link>
                <Link
                  className={styles.secondaryAction}
                  href="https://github.com/FTOD/inferinfra"
                >
                  <Translate id="homepage.hero.secondaryAction">
                    View source
                  </Translate>
                </Link>
              </div>
            </div>
            <LayerDiagram layers={layers} />
          </div>
        </header>

        <section className={styles.layersSection}>
          <div className="container">
            <div className={styles.sectionHeading}>
              <p className={styles.eyebrow}>
                <Translate id="homepage.sections.eyebrow">
                  One knowledge graph
                </Translate>
              </p>
              <Heading as="h2">
                <Translate id="homepage.sections.title">
                  Four views of the same system
                </Translate>
              </Heading>
              <p>
                <Translate id="homepage.sections.description">
                  Reference pages establish the parts. Analyses explain what happens
                  when those parts meet a real workload and objective.
                </Translate>
              </p>
            </div>
            <div className={styles.layerGrid}>
              {layers.map((layer) => (
                <Link className={styles.layerCard} to={layer.to} key={layer.title}>
                  <span className={styles.cardNumber}>{layer.number}</span>
                  <Heading as="h3">{layer.title}</Heading>
                  <p>{layer.description}</p>
                  <span className={styles.cardLink}>
                    <Translate id="homepage.sections.explore">
                      Explore section
                    </Translate>{' '}
                    <span aria-hidden="true">↗</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.questionSection}>
          <div className={clsx('container', styles.questionGrid)}>
            <div>
              <p className={styles.eyebrow}>
                <Translate id="homepage.principle.eyebrow">
                  The organizing principle
                </Translate>
              </p>
              <Heading as="h2">
                <Translate id="homepage.principle.title">
                  Start with the constraint.
                </Translate>
              </Heading>
            </div>
            <div className={styles.questionCopy}>
              <p>
                <Translate id="homepage.principle.descriptionFirst">
                  “Best” has no useful meaning without a workload. InferInfra scopes
                  conclusions by latency, throughput, memory, power, topology, cost,
                  determinism, and deployment conditions.
                </Translate>
              </p>
              <p>
                <Translate id="homepage.principle.descriptionSecond">
                  The result is a guide for reasoning about systems—not a product
                  leaderboard or a collection of context-free peak numbers.
                </Translate>
              </p>
            </div>
          </div>
        </section>
      </main>
    </Layout>
  );
}

export default HomePage;
