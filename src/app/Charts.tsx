"use client";
import { Bar, BarChart, ComposedChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Row = { day: string; severity: number | null; pain: number | null; meds: number };
type Count = { name: string; count: number };

export function SeverityChart({ data }: { data: Row[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="day" tickFormatter={(d: string) => d.slice(5)} />
        <YAxis yAxisId="s" domain={[0, 10]} />
        <Tooltip /><Legend />
        <Line yAxisId="s" type="monotone" dataKey="severity" name="Severity" stroke="#0b6bcb" strokeWidth={2} connectNulls />
        <Line yAxisId="s" type="monotone" dataKey="pain" name="Pain" stroke="#b00020" strokeWidth={2} strokeDasharray="5 3" connectNulls />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function MedOverlayChart({ data }: { data: Row[] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <ComposedChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="day" tickFormatter={(d: string) => d.slice(5)} />
        <YAxis yAxisId="s" domain={[0, 10]} />
        <YAxis yAxisId="m" orientation="right" allowDecimals={false} />
        <Tooltip /><Legend />
        <Bar yAxisId="m" dataKey="meds" name="Doses taken" fill="#9fb3c8" />
        <Line yAxisId="s" type="monotone" dataKey="severity" name="Severity" stroke="#0b6bcb" strokeWidth={2} connectNulls />
        <Line yAxisId="s" type="monotone" dataKey="pain" name="Pain" stroke="#b00020" strokeWidth={2} strokeDasharray="5 3" connectNulls />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function CountChart({ data, label }: { data: Count[]; label: string }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip />
        <Bar dataKey="count" name={label} fill="#0b6bcb" />
      </BarChart>
    </ResponsiveContainer>
  );
}
