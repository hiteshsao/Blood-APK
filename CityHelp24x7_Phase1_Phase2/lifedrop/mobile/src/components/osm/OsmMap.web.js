import React, { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { OSM_HTML } from './osmHtml';
import useOsmBridge from './useOsmBridge';
import { MapFallback } from '../../utils/maps';

/** Web build of OsmMap: the same Leaflet page in an iframe. See OsmMap.js for the props. */
const OsmMap = forwardRef(function OsmMap(props, ref) {
  const frameRef = useRef(null);
  const [key, setKey] = useState(0);
  const run = useCallback((js) => {
    try {
      frameRef.current?.contentWindow?.eval(js);
    } catch {
      // page not loaded yet; the next state change sends it again
    }
  }, []);
  const { failed, onMessage, retry } = useOsmBridge(props, ref, run);

  useEffect(() => {
    const listener = (e) => {
      if (frameRef.current && e.source === frameRef.current.contentWindow && typeof e.data === 'string') {
        onMessage(e.data);
      }
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, [onMessage]);

  if (failed) {
    return (
      <View style={[styles.fill, props.style]}>
        <MapFallback
          latitude={props.center?.latitude}
          longitude={props.center?.longitude}
          message="Map could not load. Check your internet."
          onRetry={() => { retry(); setKey((k) => k + 1); }}
        />
      </View>
    );
  }

  return (
    <View style={[styles.fill, props.style]}>
      <iframe
        key={key}
        ref={frameRef}
        title="Map"
        srcDoc={OSM_HTML}
        style={{ border: 0, width: '100%', height: '100%' }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFillObject, backgroundColor: '#FFF5F5' },
});

export default OsmMap;
