import React from 'react';
import styles from './CoverImage.module.css';

/**
 * Обложка целиком, без обрезки: картинка вписывается в рамку, а пустые поля
 * заполняет её же размытая копия. Рамку (размер, скругление) задаёт родитель.
 */
const CoverImage = ({ src, alt = '', className = '' }) => (
  <span className={`${styles.cover} ${className}`}>
    <img className={styles.backdrop} src={src} alt="" aria-hidden="true" />
    <img className={styles.image} src={src} alt={alt} />
  </span>
);

export default CoverImage;
