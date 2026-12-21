import { LOC } from "../app/i18n";
import { useEffect, useState } from "react";
import { loadWeather, weatherText, type Weather } from "../app/weather";
import { Card, num } from "./common";
import { numQ, uT, uW } from "../core/units";

const day = (d: string) => new Date(d + "T12:00:00").toLocaleDateString(LOC, { weekday: "short", day: "numeric", month: "numeric" });

export function WeatherCard({ lat, lon }: { lat: number; lon: number }) {
  const [w, setW] = useState<Weather | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    loadWeather(lat, lon).then((x) => live && setW(x)).catch(() => live && setErr(navigator.onLine ? "Počasí se nepodařilo načíst" : "Bez připojení – počasí není k dispozici"));
    return () => { live = false; };
  }, [lat.toFixed(3), lon.toFixed(3)]);
  return (
    <Card title="Počasí">
      {err ? <p className="muted">{err}</p> : !w ? <p className="muted">Načítám…</p> : (
        <>
          <p className="big">{uT(w.now.temp, (n) => num(n, 1))}, {weatherText(w.now.code)}</p>
          <p className="muted">Vítr {uW(w.now.wind, (n) => num(n, 1))} (nárazy {numQ("wind", w.now.gust, (n) => num(n, 0))}) · srážky {num(w.now.precip, 1)} mm · oblačnost {w.now.cloud} % · tlak {num(w.now.pressure, 0)} hPa</p>
          <div className="days">
            {w.days.map((d) => (
              <div key={d.date}><b>{day(d.date)}</b><span>{numQ("temp", d.tmin, (n) => num(n, 0))}–{uT(d.tmax, (n) => num(n, 0))}</span><span>{weatherText(d.code)}</span><span>{num(d.precip, 1)} mm · {uW(d.wind, (n) => num(n, 0))}</span></div>
            ))}
          </div>
          <p className="note">Zdroj: Open-Meteo</p>
        </>
      )}
    </Card>
  );
}
