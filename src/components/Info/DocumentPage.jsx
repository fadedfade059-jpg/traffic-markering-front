import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import InfoLayout from './InfoLayout';
import NotFound from '../NotFound/NotFound';
import ui from '../../shared/ui.module.css';
import styles from './Info.module.css';

// Адрес страницы — имя файла: src/content/info/terms.md открывается на /info/terms.
// Каждый документ — отдельный чанк, чтобы тексты не утяжеляли основной бандл.
const PAGES = import.meta.glob('../../content/info/*.md');

const DocumentPage = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const load = PAGES[`../../content/info/${slug}.md`];
  const content = useRef(null);
  const [page, setPage] = useState({ slug: null, html: '', failed: false });

  useEffect(() => {
    if (!load) {
      return undefined;
    }
    let active = true;
    load()
      .then((module) => {
        if (active) {
          setPage({ slug, html: module.default, failed: false });
        }
      })
      .catch(() => {
        if (active) {
          setPage({ slug, html: '', failed: true });
        }
      });
    return () => {
      active = false;
    };
  }, [load, slug]);

  // Small screens use the same table data with each column name beside its value.
  useLayoutEffect(() => {
    content.current?.querySelectorAll('table').forEach((table) => {
      const labels = Array.from(table.querySelectorAll('thead th'), (th) => th.textContent);
      if (!labels.length) return;
      table.querySelectorAll('tbody tr').forEach((row) => {
        Array.from(row.cells).forEach((cell, index) => {
          cell.dataset.label = labels[index] || '';
        });
      });
      table.dataset.stacked = 'true';
    });
  }, [page]);

  if (!load) {
    return <NotFound />;
  }

  // Внутренние ссылки из текста документа ведём через роутер, без перезагрузки страницы.
  const handleClick = (event) => {
    const href = event.target.closest('a')?.getAttribute('href');
    if (href?.startsWith('/') && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
      event.preventDefault();
      navigate(href);
    }
  };

  const isCurrent = page.slug === slug;

  return (
    <InfoLayout>
      {!isCurrent && <p role="status" className={styles.text}>Загружаем документ…</p>}
      {isCurrent && page.failed && (
        <div className={ui.errorBanner} role="alert">
          <h1 className={styles.heading}>Документ не загрузился</h1>
          <button type="button" className={ui.btnSecondary} onClick={() => window.location.reload()}>
            Повторить загрузку
          </button>
        </div>
      )}
      {isCurrent && !page.failed && (
        // Текст приходит из файлов репозитория, пользовательского ввода здесь нет.
        <div
          ref={content}
          className={styles.document}
          onClick={handleClick}
          dangerouslySetInnerHTML={{ __html: page.html }}
        />
      )}
    </InfoLayout>
  );
};

export default DocumentPage;
