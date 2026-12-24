import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import { AppText, Section } from './components';
import { formatFullDate, formatShortDate, formatWeight } from './format';
import { useTheme } from './theme';
import { niceTicks } from './ticks';

export interface ChartPoint {
  date: string;
  value: number;
}

const height = 200;
const padding = { top: 16, right: 16, bottom: 26, left: 44 };

/** One value over time. Touch or drag to read a point; it starts on the latest. */
export function ProgressChart({ title, points }: { title: string; points: ChartPoint[] }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [touched, setTouched] = useState<number | null>(null);

  const times = points.map((point) => Date.parse(point.date));
  const ticks = niceTicks(points.map((point) => point.value));
  const [low, high] = [ticks[0], ticks[ticks.length - 1]];
  const [first, last] = [times[0], times[times.length - 1]];
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const x = (time: number) => padding.left + (last === first ? 0.5 : (time - first) / (last - first)) * plotWidth;
  const y = (value: number) => padding.top + (1 - (value - low) / (high - low)) * plotHeight;

  const index = Math.min(touched ?? points.length - 1, points.length - 1);
  const selected = points[index];
  const path = points.map((point, i) => `${i ? 'L' : 'M'}${x(times[i])},${y(point.value)}`).join(' ');

  const selectNearest = (position: number) => {
    const distances = times.map((time) => Math.abs(x(time) - position));
    setTouched(distances.indexOf(Math.min(...distances)));
  };

  return (
    <Section>
      <AppText size="small" muted>
        {title}
      </AppText>
      <View style={styles.readout}>
        <AppText size="title">{formatWeight(selected.value)}</AppText>
        <AppText size="small" muted>
          {formatFullDate(selected.date)}
        </AppText>
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${title}, from ${formatWeight(points[0].value)} to ${formatWeight(points[points.length - 1].value)}. All values are listed below.`}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(event) => selectNearest(event.nativeEvent.locationX)}
        onResponderMove={(event) => selectNearest(event.nativeEvent.locationX)}
        style={styles.plot}>
        {width > 0 && (
          <Svg width={width} height={height} pointerEvents="none">
            {ticks.map((tick) => (
              <Line
                key={tick}
                x1={padding.left}
                x2={width - padding.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke={theme.border}
                strokeWidth={1}
              />
            ))}
            {ticks.map((tick) => (
              <SvgText key={tick} x={padding.left - 8} y={y(tick) + 4} fontSize={12} textAnchor="end" fill={theme.textMuted}>
                {String(tick)}
              </SvgText>
            ))}
            <SvgText
              x={last === first ? x(first) : padding.left}
              y={height - 6}
              fontSize={12}
              textAnchor={last === first ? 'middle' : 'start'}
              fill={theme.textMuted}>
              {formatShortDate(points[0].date)}
            </SvgText>
            {last !== first && (
              <SvgText x={width - padding.right} y={height - 6} fontSize={12} textAnchor="end" fill={theme.textMuted}>
                {formatShortDate(points[points.length - 1].date)}
              </SvgText>
            )}
            <Line
              x1={x(times[index])}
              x2={x(times[index])}
              y1={padding.top}
              y2={height - padding.bottom}
              stroke={theme.textMuted}
              strokeWidth={1}
            />
            <Path d={path} stroke={theme.series} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
            <Circle
              cx={x(times[index])}
              cy={y(selected.value)}
              r={5}
              fill={theme.series}
              stroke={theme.background}
              strokeWidth={2}
            />
          </Svg>
        )}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  readout: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  plot: { height },
});
