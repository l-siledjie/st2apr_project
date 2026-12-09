import { useEffect, useRef, useState } from 'react';
import { seed, apply } from './domain.js';

const key = 'solvana.pharma.preview.v1';
export function useLedger() {
  const demo = window.__SOLVANA_PREVIEW__ === true;
  const [state, setState] = useState(null);
  const [connection, setConnection] = useState(demo ? 'Practice session' : 'Connecting');
  const current = useRef(null);
  const update = (value) => {
    if (!current.current || value.version >= current.current.version) {
      current.current = value;
      setState(value);
    }
  };
  useEffect(() => {
    if (demo) {
      let initial;
      try {
        initial = JSON.parse(localStorage.getItem(key));
      } catch {}
      update(initial || seed());
      const sync = (e) => {
        if (e.key === key && e.newValue) update(JSON.parse(e.newValue));
      };
      window.addEventListener('storage', sync);
      return () => window.removeEventListener('storage', sync);
    }
    let active = true;
    const stream = new EventSource('/api/events');
    stream.onmessage = (e) => {
      if (active) {
        update(JSON.parse(e.data));
        setConnection('Live connection');
      }
    };
    stream.onerror = () => {
      if (active) setConnection('Reconnecting');
    };
    fetch('/api/state')
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((s) => {
        if (active) update(s);
      })
      .catch(() => {});
    return () => {
      active = false;
      stream.close();
    };
  }, [demo]);
  async function commit(command, version) {
    if (demo) {
      const save = () => {
        let latest = current.current;
        try {
          const other = JSON.parse(localStorage.getItem(key));
          if (other && other.version > latest.version) latest = other;
        } catch {}
        if (latest.version !== version) {
          update(latest);
          throw Error('Stock changed. Review the refreshed record before retrying.');
        }
        const next = apply(latest, command);
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          setConnection('Temporary practice session');
        }
        update(next);
      };
      try {
        if (navigator.locks?.request) return await navigator.locks.request(key, save);
      } catch (error) {
        if (error.name !== 'SecurityError' && error.name !== 'NotAllowedError') throw error;
      }
      return save();
    }
    const r = await fetch('/api/commands', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version, command }),
    });
    const result = await r.json();
    if (!r.ok) {
      if (result.state) update(result.state);
      throw Error(result.error);
    }
    update(result);
  }
  return { state, connection, commit, demo };
}
