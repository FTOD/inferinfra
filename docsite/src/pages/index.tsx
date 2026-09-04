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
        message: '模型架构',
        description: 'Title of the model architectures section on the homepage',
      }),
      shortTitle: translate({
        id: 'homepage.layer.models.shortTitle',
        message: '模型',
        description: 'Short model layer label in the homepage diagram',
      }),
      description: translate({
        id: 'homepage.layer.models.description',
        message:
          '模型结构、张量形状、上下文、数值精度与通信需求。',
        description: 'Description of the model architectures section',
      }),
      to: '/docs/models/',
    },
    {
      number: '02',
      title: translate({
        id: 'homepage.layer.software.title',
        message: '软件栈',
        description: 'Title of the software stack section on the homepage',
      }),
      shortTitle: translate({
        id: 'homepage.layer.software.shortTitle',
        message: '软件',
        description: 'Short software layer label in the homepage diagram',
      }),
      description: translate({
        id: 'homepage.layer.software.description',
        message:
          '执行引擎、编译器、Kernel、调度器、内存管理与编排系统。',
        description: 'Description of the software stack section',
      }),
      to: '/docs/software/',
    },
    {
      number: '03',
      title: translate({
        id: 'homepage.layer.hardware.title',
        message: '硬件平台',
        description: 'Title of the hardware platforms section on the homepage',
      }),
      shortTitle: translate({
        id: 'homepage.layer.hardware.shortTitle',
        message: '硬件',
        description: 'Short hardware layer label in the homepage diagram',
      }),
      description: translate({
        id: 'homepage.layer.hardware.description',
        message:
          '计算格式、存储层次、数据移动、互连拓扑与完整系统。',
        description: 'Description of the hardware platforms section',
      }),
      to: '/docs/hardware/',
    },
    {
      number: '04',
      title: translate({
        id: 'homepage.layer.analyses.title',
        message: '跨层分析',
        description: 'Title of the cross-layer analyses section on the homepage',
      }),
      shortTitle: translate({
        id: 'homepage.layer.analyses.shortTitle',
        message: '分析',
        description: 'Short analysis layer label in the homepage diagram',
      }),
      description: translate({
        id: 'homepage.layer.analyses.description',
        message:
          '围绕实际约束，对完整推理栈进行推理、分析与测量。',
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
        message: 'InferInfra 相互关联的四个层面',
        description: 'Accessible label for the homepage stack diagram',
      })}
    >
      <div className={styles.diagramHeader}>
        <span>
          <Translate id="homepage.diagram.title">推理系统</Translate>
        </span>
        <span className={styles.liveMarker}>
          <Translate id="homepage.diagram.crossLayer">跨层</Translate>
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
            <Translate id="homepage.diagram.constraint">约束</Translate>
          </span>
          <span className={styles.diagramOutcome}>
            <Translate id="homepage.diagram.tradeoffs">权衡</Translate>
          </span>
        </div>
      </div>
      <div className={styles.diagramFooter}>
        <span>
          <Translate id="homepage.diagram.latency">延迟</Translate>
        </span>
        <span>
          <Translate id="homepage.diagram.throughput">吞吐量</Translate>
        </span>
        <span>
          <Translate id="homepage.diagram.memory">内存</Translate>
        </span>
        <span>
          <Translate id="homepage.diagram.power">功耗</Translate>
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
        message: '贯穿全栈的 AI 推理系统',
        description: 'Homepage browser title',
      })}
      description={translate({
        id: 'homepage.meta.description',
        message:
          '一份面向研究的技术指南，连接模型架构、推理软件、硬件平台与部署约束。',
        description: 'Homepage metadata description',
      })}
    >
      <main>
        <header className={styles.hero}>
          <div className={clsx('container', styles.heroGrid)}>
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}>
                <Translate id="homepage.hero.eyebrow">
                  端到端 AI 推理
                </Translate>
              </p>
              <Heading as="h1" className={styles.heroTitle}>
                <Translate id="homepage.hero.title">
                  理解完整的推理技术栈。
                </Translate>
              </Heading>
              <p className={styles.heroSubtitle}>
                <Translate id="homepage.hero.subtitle">
                  一份持续更新的技术指南，梳理共同决定推理行为的模型结构、
                  软件映射、硬件特性与实际约束。
                </Translate>
              </p>
              <div className={styles.heroActions}>
                <Link className={styles.primaryAction} to="/docs/">
                  <Translate id="homepage.hero.primaryAction">
                    进入技术指南
                  </Translate>
                  <span aria-hidden="true">→</span>
                </Link>
                <Link
                  className={styles.secondaryAction}
                  href="https://github.com/FTOD/inferinfra"
                >
                  <Translate id="homepage.hero.secondaryAction">
                    查看源代码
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
                  一张知识图谱
                </Translate>
              </p>
              <Heading as="h2">
                <Translate id="homepage.sections.title">
                  同一个系统的四个视角
                </Translate>
              </Heading>
              <p>
                <Translate id="homepage.sections.description">
                  参考页面定义各个组成部分；分析文章解释它们面对真实工作负载与
                  目标时如何相互作用。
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
                      浏览本节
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
                  组织原则
                </Translate>
              </p>
              <Heading as="h2">
                <Translate id="homepage.principle.title">
                  从约束出发。
                </Translate>
              </Heading>
            </div>
            <div className={styles.questionCopy}>
              <p>
                <Translate id="homepage.principle.descriptionFirst">
                  脱离工作负载谈“最佳”没有实际意义。InferInfra
                  以延迟、吞吐量、内存、功耗、拓扑、成本、确定性和部署条件来界定
                  结论的适用范围。
                </Translate>
              </p>
              <p>
                <Translate id="homepage.principle.descriptionSecond">
                  因此，这是一份用于分析系统的指南，而不是产品排行榜，也不是一组
                  脱离上下文的峰值数字。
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
