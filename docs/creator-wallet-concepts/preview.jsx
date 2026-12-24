import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useMatch, useNavigate } from 'react-router-dom';
import CreatorWallet from '../../src/components/CreatorEarnings/CreatorWallet.jsx';
import { formatRubles } from '../../src/shared/money.js';
import { payoutOptions, networkTitle, payoutQuote, payoutFee, parsePayoutAmount } from '../../src/shared/payout.mjs';
import { payoutDate } from '../../src/shared/payoutQueue.mjs';
import { wallet, rows } from 'virtual:demo-wallet';
import '../../src/index.css';
import './preview.css';

const root = '/app/earnings';
const choices = payoutOptions(wallet);

function Breakdown({ gross, quote, paid = false }) {
  return <div aria-live="polite">
    {quote.error ? <p role="alert">{quote.error}</p> : <dl>
      <div><dt>С баланса</dt><dd>{formatRubles(gross)}</dd></div>
      <div><dt>Комиссия OFFER · {wallet.commissionPercent}%</dt><dd>−{formatRubles(quote.commissionKopecks)}</dd></div>
      <div><dt>Сбор сети</dt><dd>−{payoutFee(quote.networkFeeKopecks)}</dd></div>
      <div><dt>{paid ? 'Получено' : 'К переводу'}</dt><dd>{payoutFee(quote.transferKopecks)}</dd></div>
    </dl>}
  </div>;
}

function Calculator() {
  const max = String(wallet.balanceKopecks / 100);
  const [amount, setAmount] = useState(max);
  const [network, setNetwork] = useState(choices[0].network);
  const gross = parsePayoutAmount(amount);
  return <>
    <h2 id="modal-title">Расчёт вывода</h2>
    <p>Демо без адресов и отправки. Средства останутся на балансе.</p>
    <label htmlFor="amount">Сумма в долларах</label>
    <div className="amount">
      <input id="amount" inputMode="decimal" value={amount} maxLength={14} autoComplete="off"
        onChange={event => setAmount(event.target.value)} />
      <button type="button" onClick={() => setAmount(max)}>Все {formatRubles(wallet.balanceKopecks)}</button>
    </div>
    <label htmlFor="network">Сеть</label>
    <select id="network" value={network} onChange={event => setNetwork(event.target.value)}>
      {choices.map(({network}) => <option key={network} value={network}>{networkTitle(network)}</option>)}
    </select>
    <Breakdown gross={gross} quote={payoutQuote(wallet, network, gross)} />
  </>;
}

function Receipt({ row }) {
  const paid = row.status === 'CONFIRMED';
  const gross = -row.amountKopecks;
  const quote = { ...row, commissionKopecks: gross - row.networkFeeKopecks - row.transferKopecks };
  return <>
    <h2 id="modal-title">Чек и комиссии</h2>
    <p>Демо · № {row.publicId} · {row.statusDescription}</p>
    <h3>{networkTitle(row.network)}</h3>
    <p>Заявка от {payoutDate(row.createdAt)}{!paid && <><br/>Отправка до {payoutDate(row.dueAt)}</>}</p>
    <Breakdown gross={gross} quote={quote} paid={paid}/>
  </>;
}

function Popup({ children, close }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} aria-labelledby="modal-title" onCancel={close}
    onClick={event => { if (event.target === dialog.current) close(); }}>
    <section>
      <button type="button" className="close" aria-label="Закрыть" onClick={close}>×</button>
      {children}
      <button type="button" className="back" onClick={close}>Вернуться в кошелёк</button>
    </section>
  </dialog>;
}

function Preview() {
  const navigate = useNavigate();
  const page = useMatch(root + '/:id')?.params.id;
  const row = rows.find(item => item.publicId === page);
  return <main>
    <header><h1>Мой заработок</h1><span>Демо · вымышленные данные</span></header>
    <CreatorWallet wallet={wallet} rows={rows} minimum={wallet.minPayoutKopecks}
      canPayout={wallet.payoutAvailable} onOpen={() => navigate(root + '/calculate')} />
    {page && <Popup close={() => navigate(-1)}>{row ? <Receipt row={row}/> : <Calculator/>}</Popup>}
  </main>;
}

createRoot(document.getElementById('preview')).render(
  <MemoryRouter initialEntries={[root]}><Preview/></MemoryRouter>
);
