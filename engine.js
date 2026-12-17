const AfiqAI = {

    ema(data, period) {
        if (data.length < period) return null;

        let value = data
            .slice(0, period)
            .reduce((a, b) => a + b.close, 0) / period;

        const multiplier = 2 / (period + 1);

        for (let i = period; i < data.length; i++) {
            value = (data[i].close - value) *
                multiplier + value;
        }

        return value;
    },

    rsi(data, period = 14) {
        if (data.length < period + 1) return null;

        let gain = 0;
        let loss = 0;

        for (let i = 1; i <= period; i++) {
            const change = data[i].close - data[i - 1].close;
            if (change > 0) gain += change;
            else loss -= change;
        }

        let avgGain = gain / period;
        let avgLoss = loss / period;

        for (let i = period + 1; i < data.length; i++) {
            const change = data[i].close - data[i - 1].close;

            avgGain = (avgGain * (period - 1) +
                Math.max(change, 0)) / period;

            avgLoss = (avgLoss * (period - 1) +
                Math.max(-change, 0)) / period;
        }

        if (avgLoss === 0) return 100;

        return 100 - (100 / (1 + avgGain / avgLoss));
    },

    atr(data, period = 14) {
        if (data.length < period + 1) return null;

        const ranges = [];

        for (let i = 1; i < data.length; i++) {
            const current = data[i];
            const previous = data[i - 1];

            ranges.push(Math.max(
                current.high - current.low,
                Math.abs(current.high - previous.close),
                Math.abs(current.low - previous.close)
            ));
        }

        return ranges.slice(-period)
            .reduce((a, b) => a + b, 0) / period;
    },

    analyzeTimeframe(data) {
        if (!Array.isArray(data) || data.length < 60) {
            return { direction: "WAIT" };
        }

        const fastEMA = this.ema(data, 20);
        const slowEMA = this.ema(data, 50);
        const rsi = this.rsi(data);
        const price = data[data.length - 1].close;

        let score = 0;

        if (fastEMA > slowEMA) score++;
        if (fastEMA < slowEMA) score--;

        if (price > fastEMA) score++;
        if (price < fastEMA) score--;

        if (rsi > 55 && rsi < 70) score++;
        if (rsi < 45 && rsi > 30) score--;

        let direction = "SIDEWAYS";

        if (score >= 2) direction = "BULLISH";
        if (score <= -2) direction = "BEARISH";

        return {
            direction,
            score,
            rsi,
            ema20: fastEMA,
            ema50: slowEMA,
            price
        };
    },

    marketDirection(data) {
        const h1 = this.analyzeTimeframe(data.H1 || []);
        const h4 = this.analyzeTimeframe(data.H4 || []);

        if (typeof h1.score !== "number" ||
    typeof h4.score !== "number") return "WAIT";

        if (h1.direction === "BULLISH" &&
            h4.direction === "BULLISH") return "BULLISH";

        if (h1.direction === "BEARISH" &&
            h4.direction === "BEARISH") return "BEARISH";

        if (h1.direction === "SIDEWAYS" &&
            h4.direction === "SIDEWAYS") return "SIDEWAYS";

        return "WAIT";
    },

    signal(data, mode) {

        const frames = mode === "SCALPING"
            ? ["M1", "M5", "M15"]
            : ["M15", "H1", "H4"];

        const results = frames.map(tf =>
            this.analyzeTimeframe(data[tf] || [])
        );

        if (results.some(r => typeof r.score !== "number")) {
            return { signal: "WAIT", reason: "INSUFFICIENT DATA" };
        }

        const bullish = results.every(
            r => r.direction === "BULLISH"
        );

        const bearish = results.every(
            r => r.direction === "BEARISH"
        );

        if (!bullish && !bearish) {
            return {
                signal: "WAIT",
                reason: "WAITING FOR TREND CONFIRMATION"
            };
        }

        const entry = results[results.length - 1].price;

        const candles = data[frames[frames.length - 1]];
        const atr = this.atr(candles);

        if (!Number.isFinite(atr) || atr <= 0) {
            return { signal: "WAIT" };
        }

        const isBuy = bullish;
        const slDistance = atr * 1.5;

        const sl = isBuy
            ? entry - slDistance
            : entry + slDistance;

        const tp1 = isBuy
            ? entry + slDistance
            : entry - slDistance;

        const tp2 = isBuy
            ? entry + slDistance * 2
            : entry - slDistance * 2;

        return {
            signal: isBuy ? "BUY" : "SELL",
            entry: Number(entry.toFixed(2)),
            sl: Number(sl.toFixed(2)),
            tp1: Number(tp1.toFixed(2)),
            tp2: Number(tp2.toFixed(2)),
            reason: "ALL TIMEFRAMES CONFIRMED"
        };
    }
};

window.AfiqEngine = AfiqAI;