import React, { forwardRef, useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { OSM_HTML } from './osmHtml';
import useOsmBridge from './useOsmBridge';
import { MapFallback } from '../../utils/maps';

/**
 * OpenStreetMap map (free, no Google key). Props:
 * - center {latitude, longitude}, zoom (3–18), interactive (default true)
 * - circle {center, radius (m), color}, fitCircle: zoom so the whole circle shows
 * - markers [{id, latitude, longitude, label?, color?, title?, selected?, draggable?}]
 * - onPress(coord), onMarkerPress(id), onMarkerDragEnd(id, coord)
 * ref.flyTo(latitude, longitude, zoom) moves the map smoothly.
 * Without internet it shows MapFallback with an "Open in Google Maps" button.
 */
const OsmMap = forwardRef(function OsmMap(props, ref) {
  const webRef = useRef(null);
  const [key, setKey] = useState(0);
  const run = useCallback((js) => webRef.current?.injectJavaScript(js), []);
  const { failed, onMessage, retry } = useOsmBridge(props, ref, run);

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
    <WebView
      key={key}
      ref={webRef}
      style={[styles.fill, props.style]}
      source={{ html: OSM_HTML, baseUrl: 'https://mycityzone.com/' }}
      originWhitelist={['*']}
      onMessage={(e) => onMessage(e.nativeEvent.data)}
      onError={() => onMessage('{"type":"error"}')}
      javaScriptEnabled
      scrollEnabled={false}
      nestedScrollEnabled
      setSupportMultipleWindows={false}
      overScrollMode="never"
    />
  );
});

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFillObject, backgroundColor: '#FFF5F5' },
});

export default OsmMap;
