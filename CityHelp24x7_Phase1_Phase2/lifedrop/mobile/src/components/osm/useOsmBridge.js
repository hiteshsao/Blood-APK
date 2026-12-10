import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { toMapState } from './osmHtml';

const LOAD_TIMEOUT_MS = 15000;

/**
 * Shared logic of the native and web OsmMap: keeps the page in step with the props, turns the
 * page's messages into callbacks, and reports `failed` when the map could not load (no internet).
 * `run(js)` runs a line of JavaScript inside the page.
 */
export default function useOsmBridge(props, ref, run) {
  const { onPress, onMarkerPress, onMarkerDragEnd } = props;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const handlers = useRef({});
  handlers.current = { onPress, onMarkerPress, onMarkerDragEnd };

  const stateJson = useMemo(
    () => JSON.stringify(toMapState(props)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify([props.center, props.zoom, props.interactive, props.circle, props.markers, props.fitCircle])]
  );

  useEffect(() => {
    if (ready) run(`window.__setState(${JSON.stringify(stateJson)}); true;`);
  }, [ready, stateJson, run]);

  useEffect(() => {
    if (ready || failed) return undefined;
    const t = setTimeout(() => setFailed(true), LOAD_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [ready, failed]);

  useImperativeHandle(ref, () => ({
    flyTo: (latitude, longitude, zoom) => {
      if (ready) run(`window.__flyTo(${Number(latitude)}, ${Number(longitude)}, ${Number(zoom) || 0}); true;`);
    },
  }), [ready, run]);

  const onMessage = useCallback((raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    const h = handlers.current;
    if (msg.type === 'ready') {
      setFailed(false);
      setReady(true);
    } else if (msg.type === 'error') {
      setFailed(true);
    } else if (msg.type === 'press') {
      h.onPress?.({ latitude: msg.latitude, longitude: msg.longitude });
    } else if (msg.type === 'marker') {
      h.onMarkerPress?.(msg.id);
    } else if (msg.type === 'dragend') {
      h.onMarkerDragEnd?.(msg.id, { latitude: msg.latitude, longitude: msg.longitude });
    }
  }, []);

  const retry = useCallback(() => {
    setReady(false);
    setFailed(false);
  }, []);

  return { ready, failed, onMessage, retry };
}
