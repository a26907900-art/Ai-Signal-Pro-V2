const AfiqAI = {

    ema(candles, period) {
        if (candles.length < period) return null;

        const k = 2 / (period + 1);
        let value = candles[0].close;

        for (let i = 1; i < candles.length; i++) {
            value = candles[i].close * k +
                    value * (1 - k);
        }

        return value;
    },

    direction(candles) {
        if (!candles || candles.length < 60)
            return "WAIT";

        const fast = this.ema(candles.slice(-60), 20);
        const slow = this.ema(candles.slice(-60), 50);

        const price = candles[candles.length - 1].close;

        if (fast > slow && price > fast)
            return "BULLISH";

        if (fast < slow && price < fast)
            return "BEARISH";

        return "SIDEWAYS";
    },

    liquiditySweep(candles) {
        if (!candles || candles.length < 22)
            return "NONE";

        const recent = candles.slice(-21, -1);
        const last = candles[candles.length - 1];

        const previousHigh = Math.max(
            ...recent.map(c => c.high)
        );

        const previousLow = Math.min(
            ...recent.map(c => c.low)
        );

        if (last.low < previousLow &&
            last.close > previousLow)
            return "SELL SIDE SWEPT";

        if (last.high > previousHigh &&
            last.close < previousHigh)
            return "BUY SIDE SWEPT";

        return "NONE";
    },

    structure(candles) {
        if (!candles || candles.length < 30)
            return "NONE";

        const last = candles[candles.length - 1];
        const previous = candles.slice(-21, -1);

        const high = Math.max(
            ...previous.map(c => c.high)
        );

        const low = Math.min(
            ...previous.map(c => c.low)
        );

        if (last.close > high)
            return "BULLISH MSS";

        if (last.close < low)
            return "BEARISH MSS";

        return "NONE";
    },

    fvg(candles) {
        if (!candles || candles.length < 3)
            return "NONE";

        const a = candles[candles.length - 3];
        const c = candles[candles.length - 1];

        if (c.low > a.high)
            return "BULLISH FVG";

        if (c.high < a.low)
            return "BEARISH FVG";

        return "NONE";
    },

    rejection(candles) {
        if (!candles || candles.length < 1)
            return "NONE";

        const c = candles[candles.length - 1];

        const body = Math.abs(c.close - c.open);
        const lowerWick =
            Math.min(c.open, c.close) - c.low;
        const upperWick =
            c.high - Math.max(c.open, c.close);

        if (lowerWick > body * 1.5 &&
            c.close > c.open)
            return "BULLISH REJECTION";

        if (upperWick > body * 1.5 &&
            c.close < c.open)
            return "BEARISH REJECTION";

        return "NONE";
    },

    analyze(candles, direction) {
        if (!candles || candles.length < 60) {
            return { signal: "WAIT" };
        }

        const sweep = this.liquiditySweep(candles);
        const mss = this.structure(candles);
        const fvg = this.fvg(candles);
        const reject = this.rejection(candles);

        const buy =
            direction === "BULLISH" &&
            sweep === "SELL SIDE SWEPT" &&
            mss === "BULLISH MSS" &&
            fvg === "BULLISH FVG" &&
            reject === "BULLISH REJECTION";

        const sell =
            direction === "BEARISH" &&
            sweep === "BUY SIDE SWEPT" &&
            mss === "BEARISH MSS" &&
            fvg === "BEARISH FVG" &&
            reject === "BEARISH REJECTION";

        if (!buy && !sell) {
            return {
                signal: "WAIT",
                sweep,
                mss,
                fvg,
                rejection: reject
            };
        }

        const last = candles[candles.length - 1];

        const entry = last.close;

        const stop = buy
            ? Math.min(...candles.slice(-10).map(c => c.low))
            : Math.max(...candles.slice(-10).map(c => c.high));

        const risk = Math.abs(entry - stop);

        if (!Number.isFinite(risk) || risk <= 0)
            return { signal: "WAIT" };

        return {
            signal: buy ? "BUY" : "SELL",
            entry,
            sl: stop,
            tp1: buy ? entry + risk : entry - risk,
            tp2: buy ? entry + risk * 2 : entry - risk * 2,
            sweep,
            mss,
            fvg,
            rejection: reject
        };
    }
};

window.AfiqEngine = AfiqAI;