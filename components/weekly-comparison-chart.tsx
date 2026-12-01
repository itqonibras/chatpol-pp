"use client";

import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { DayStat } from "@/lib/stats";

export function WeeklyComparisonChart({
  data,
  isCurrentWeek,
}: {
  data: DayStat[];
  isCurrentWeek: boolean;
}) {
  const chartConfig = {
    value: {
      label: isCurrentWeek ? "Minggu ini" : "Minggu dipilih",
      color: "var(--chart-1)",
    },
    previous: {
      label: isCurrentWeek ? "Minggu lalu" : "Minggu sebelumnya",
      color: "var(--chart-2)",
    },
  } satisfies ChartConfig;

  return (
    <Card className="flex flex-col border-border/70 bg-card lg:col-span-7 lg:min-h-0">
      <CardHeader className="pb-2">
        <CardTitle className="font-heading text-lg">Aktivitas Harian</CardTitle>
        <CardDescription>
          Perbandingan jumlah pesan per hari terhadap minggu sebelumnya.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 items-center pt-2 lg:min-h-0">
        <ChartContainer
          config={chartConfig}
          className="h-56 w-full lg:h-full lg:max-h-[300px]"
        >
          <LineChart
            accessibilityLayer
            data={data}
            margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
          >
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Line
              dataKey="previous"
              type="monotone"
              stroke="var(--color-previous)"
              strokeWidth={2}
              dot={false}
            />
            <Line
              dataKey="value"
              type="monotone"
              stroke="var(--color-value)"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
