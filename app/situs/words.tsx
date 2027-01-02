import styles from './site.module.css';

/** A heading whose words rise one after the other as it is scrolled into view. */
export function Rise({
  text,
  id,
  as: Tag = 'h2',
}: {
  text: string;
  id?: string;
  as?: 'h2' | 'h3';
}) {
  const words = text.split(' ');
  return (
    <Tag id={id} className={styles.rise} data-move="arrive" aria-label={text}>
      {words.map((word, i) => (
        <span key={i} aria-hidden>
          <i style={{ '--i': i / Math.max(1, words.length) } as React.CSSProperties}>{word}</i>{' '}
        </span>
      ))}
    </Tag>
  );
}
