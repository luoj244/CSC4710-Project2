import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { MESSAGE_LABELS, day, money, when } from '../constants.js';
import QuoteCard from './QuoteCard.jsx';
import QuoteBuilder from './QuoteBuilder.jsx';

// Everything about quoting one request, for both roles: every quote version (nothing is overwritten),
// the conversation in time order, and whatever actions the current user is allowed to take.
export default function Negotiation({ request, rooms, isAdmin, version, onChange, setNotice }) {
  const [hist, setHist] = useState(null);
  const [error, setError] = useState('');
  const [panel, setPanel] = useState(null); // 'builder' | 'accept' | 'reject' | 'counter'
  const [text, setText] = useState('');
  const [budget, setBudget] = useState('');
  const [startDate, setStartDate] = useState('');

  useEffect(() => {
    api.get(`/quotes/request/${request.request_id}`).then(setHist).catch((e) => setError(e.message));
  }, [request.request_id, version]);

  if (!hist) return error ? <p className="err">{error}</p> : null;

  const negotiable = request.status === 'submitted' || request.status === 'quoted';
  const latest = hist.quotes.at(-1);

  const close = () => { setPanel(null); setText(''); setBudget(''); setStartDate(''); };
  const run = async (fn, okMessage) => {
    setError('');
    try {
      const result = await fn();
      if (okMessage) setNotice(typeof okMessage === 'function' ? okMessage(result) : okMessage);
      close();
      onChange();
    } catch (e) { setError(e.message); }
  };

  const post = (url, body, ok) => run(() => api.post(url, body), ok);

  return (
    <div>
      <div className="row between">
        <h2 className="section-title">Quotes and negotiation</h2>
        {isAdmin && negotiable && panel !== 'builder' && (
          <button onClick={() => setPanel('builder')}>{latest ? 'Send a revised quote' : 'Create quote'}</button>
        )}
      </div>
      {error && <p className="err">{error}</p>}

      {isAdmin && panel === 'builder' && (
        <QuoteBuilder
          request={request}
          rooms={rooms}
          previous={latest}
          onCancel={close}
          onSaved={() => { setNotice('Quote sent to the client.'); close(); onChange(); }}
        />
      )}

      {!hist.quotes.length && <p className="muted">{isAdmin ? 'No quote yet.' : 'Anna has not sent a quote yet. You will see it here.'}</p>}

      {[...hist.quotes].reverse().map((q) => (
        <QuoteCard key={q.quote_id} quote={q} isLatest={q === latest}>
          {/* Only the client acts on an open quote, and Anna never answers her own quote. */}
          {!isAdmin && q.status === 'open' && negotiable && (
            <div className="stack">
              {!panel && (
                <div className="row">
                  <button onClick={() => setPanel('accept')}>Accept quote</button>
                  <button className="secondary" onClick={() => setPanel('counter')}>Make a counteroffer</button>
                  <button className="secondary" onClick={() => setPanel('reject')}>Reject this quote</button>
                </div>
              )}
              {panel === 'accept' && (
                <div className="form">
                  <p><strong>Accept for {money(q.total_price)}?</strong> Anna's price and schedule become an order.</p>
                  <label>Message (optional)<textarea rows="2" value={text} onChange={(e) => setText(e.target.value)} /></label>
                  <div className="row">
                    <button onClick={() => post(`/quotes/${q.quote_id}/accept`, { message: text }, 'Quote accepted. Your order has been created.')}>Yes, accept</button>
                    <button className="secondary" onClick={close}>Back</button>
                  </div>
                </div>
              )}
              {panel === 'reject' && (
                <div className="form">
                  <label>Why are you rejecting it? (required)<textarea rows="2" value={text} onChange={(e) => setText(e.target.value)} /></label>
                  <div className="row">
                    <button disabled={!text.trim()} onClick={() => post(`/quotes/${q.quote_id}/reject`, { message: text }, 'Quote rejected. Anna can send a new one.')}>Reject quote</button>
                    <button className="secondary" onClick={close}>Back</button>
                  </div>
                </div>
              )}
              {panel === 'counter' && (
                <div className="form">
                  <label>What would you like changed? (required)<textarea rows="2" value={text} onChange={(e) => setText(e.target.value)} /></label>
                  <div className="row">
                    <label>Your budget ($, optional)
                      <input type="number" min="0" step="0.01" value={budget} onChange={(e) => setBudget(e.target.value)} />
                    </label>
                    <label>Preferred start (optional)
                      <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                    </label>
                  </div>
                  <div className="row">
                    <button disabled={!text.trim()} onClick={() => post(`/quotes/request/${request.request_id}/counter`,
                      { message: text, proposed_budget: budget, proposed_start: startDate }, 'Counteroffer sent. This quote stays open until Anna replies.')}>Send counteroffer</button>
                    <button className="secondary" onClick={close}>Back</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </QuoteCard>
      ))}

      <h3 className="section-title">Conversation</h3>
      {!hist.messages.length && <p className="muted">No messages yet.</p>}
      <ul className="timeline">
        {hist.messages.map((m) => (
          <li key={m.msg_id} className={m.sender_role === 'anna' ? 'from-anna' : 'from-client'}>
            <div className="meta">
              {m.sender_role === 'anna' ? 'Anna' : 'Client'} · {MESSAGE_LABELS[m.msg_type] || m.msg_type} · {when(m.created_at)}
              {m.quote_id && ` · quote v${hist.quotes.find((q) => q.quote_id === m.quote_id)?.version_no ?? '?'}`}
            </div>
            <div>{m.message}</div>
            {(m.proposed_budget !== null || m.proposed_start) && (
              <div className="muted">
                {m.proposed_budget !== null && <>Proposed budget {money(m.proposed_budget)}. </>}
                {m.proposed_start && <>Preferred start {day(m.proposed_start)}.</>}
              </div>
            )}
          </li>
        ))}
      </ul>

      {negotiable && (
        <div className="card form">
          <label>Add a note
            <textarea rows="2" value={panel === 'note' ? text : ''} onFocus={() => panel !== 'note' && (close(), setPanel('note'))}
              onChange={(e) => { setPanel('note'); setText(e.target.value); }}
              placeholder={isAdmin ? 'Answer a question without changing the price' : 'Ask Anna a question'} />
          </label>
          {panel === 'note' && (
            <div>
              <button disabled={!text.trim()} onClick={() => post(`/quotes/request/${request.request_id}/note`, { message: text })}>Send note</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
