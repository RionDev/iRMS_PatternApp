import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { BarChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption } from 'echarts/core';
import type { Theme } from '@common/styles/theme';

echarts.use([BarChart, GridComponent, TooltipComponent, CanvasRenderer]);

export interface ChartClickParams {
  name: string;
  seriesName?: string;
  dataIndex: number;
}

interface EChartProps {
  option: EChartsCoreOption;
  height: number;
  onClick?: (params: ChartClickParams) => void;
}

/** ECharts 캔버스 래퍼 (샘플 앱 통계에서 복사) — option 교체 시 전체 갱신(notMerge)으로 테마 전환에 대응 */
export function EChart({ option, height, onClick }: EChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    const chart = echarts.init(container);
    chartRef.current = chart;
    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (!chart.isDisposed()) {
        chart.off('click');
        chart.dispose();
      }
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    chartRef.current?.setOption(option, true);
  }, [option]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !onClick) return undefined;
    const handler = (params: unknown) => onClick(params as ChartClickParams);
    chart.on('click', handler);
    return () => {
      if (!chart.isDisposed()) chart.off('click', handler);
    };
  }, [onClick]);

  return <div ref={containerRef} style={{ width: '100%', height: `${height}px`, cursor: onClick ? 'pointer' : undefined }} />;
}

export interface StackSeries {
  name: string;
  color: string;
  /** null 은 막대 없음 (0 과 다르다) */
  data: (number | null)[];
}

/** 일별 쌓은 막대 — 목업처럼 축선 · 날짜만, 범례는 카드 머리에 따로 */
export function stackedBarOption(theme: Theme, labels: string[], series: StackSeries[]): EChartsCoreOption {
  return {
    backgroundColor: 'transparent',
    textStyle: { color: theme.colors.textMuted, fontFamily: theme.fontFamily },
    animation: false,
    grid: { left: 8, right: 8, top: 12, bottom: 4, containLabel: true },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: theme.colors.surface,
      borderColor: theme.colors.border,
      textStyle: { color: theme.colors.text, fontSize: 12 },
    },
    xAxis: {
      type: 'category',
      data: labels,
      axisLine: { lineStyle: { color: theme.colors.border } },
      axisTick: { show: false },
      axisLabel: { color: theme.colors.textMuted, fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: theme.colors.textMuted, fontSize: 11 },
      splitLine: { lineStyle: { color: theme.colors.border, opacity: 0.6 } },
    },
    series: series.map((s) => ({
      name: s.name,
      type: 'bar',
      stack: 'total',
      barCategoryGap: '4%',
      itemStyle: { color: s.color },
      emphasis: { focus: 'none' },
      data: s.data,
    })),
  };
}
