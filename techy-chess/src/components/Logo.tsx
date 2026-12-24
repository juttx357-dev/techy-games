import knight from '../assets/pieces/wN.svg';
import styles from './Logo.module.css';

interface LogoProps {
  small?: boolean;
}

/** Techy. Chess mark: the cburnett knight on a dark rounded tile. */
export default function Logo({ small = false }: LogoProps) {
  return (
    <span className={`${styles.mark} ${small ? styles.small : ''}`} aria-hidden="true">
      <img className={styles.knight} src={knight} alt="" draggable={false} />
    </span>
  );
}
