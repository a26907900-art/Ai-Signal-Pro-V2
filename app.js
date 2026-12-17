const API = "https://biquote.io/api/XAUUSD";

const TIMEFRAMES = {
    M1: "1m",
    M5: "5m",
    M15: "15m",
    H1: "1h",
    H4: "4h"
};

const $ = id => document.getElementById(id);

function setText(id, value) {
    const el = $(id);
    if (el) el.textContent = value;
}

function getCard(title) {
    return [...document.querySelectorAll(".card")]
        .find(card => card.querySelector(".title")?.textContent
        .toUpperCase().includes(title));
}

function setCardValues(title, values) {
    const card = getCard(title);
    if (!card) return;

    const fields = card.querySelectorAll(".data .value");

    values.forEach((value, index) => {
        if (fields[index]) {
            fields[index].textContent = value;
        }
    });
}

async function getJSON(url) {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("API HTTP " + response.status);
    }

    return response.json();
}

async function getCandles(interval) {
    const url = `${API}/ohlc?interval=${interval}&limit=100`;

    const result = await getJSON(url);

    if (!Array.isArray(result.bars)) {
        throw new Error("Data candle tidak sah");
    }

    return result.bars
        .filter(c => !c.isOpen)
        .map(c => ({
            open: Number(c.open),
            high: Number(c.high),
            low: Number(c.low),
            close: Number(c.close)
        }))
        .filter(c =>
            Number.isFinite(c.open) &&
            Number.isFinite(c.high) &&
            Number.isFinite(c.low) &&
            Number.isFinite(c.close)
        )
        .reverse();
}

function showSignal(id, result) {
    if (!result || !result.signal) {
        setText(id, "WAIT");
        return;
    }

    setText(id, result.signal);

    const title = id === "scalp"
        ? "SCALPING AI"
        : "INTRADAY AI";

    if (result.signal === "BUY" || result.signal === "SELL") {
        setCardValues(title, [
            result.entry,
            result.sl,
            result.tp1,
            result.tp2
        ].map(v =>
            Number.isFinite(Number(v))
                ? Number(v).toFixed(2)
                : "-"
        ));
    } else {
        setCardValues(title, ["-", "-", "-", "-"]);
    }
}

async function runAfiqAI() {
    try {
        setText("connection", "SEDANG MENGAMBIL DATA...");

        const priceData = await getJSON(API);

        if (!Number.isFinite(Number(priceData.mid))) {
            throw new Error("Harga GOLD tidak sah");
        }

        setText("price", Number(priceData.mid).toFixed(2));

        const frames = {};

        for (const [name, interval] of Object.entries(TIMEFRAMES)) {
            frames[name] = await getCandles(interval);
        }

        if (!window.AfiqEngine) {
            throw new Error("Engine tidak dijumpai");
        }

        const direction =
            window.AfiqEngine.marketDirection(frames);

        const directionValue =
            direction?.signal ||
            direction?.direction ||
            "WAIT";

        setText("direction", directionValue);

        const scalp =
            window.AfiqEngine.signal(frames, "SCALPING");

        const intraday =
            window.AfiqEngine.signal(frames, "INTRADAY");

        showSignal("scalp", scalp);
        showSignal("intraday", intraday);

        setText("connection", "DATA BERJAYA DISAMBUNGKAN");

    } catch (error) {
        console.error("AFIQ AI ERROR:", error);

        setText("connection", "DATA TIDAK DAPAT DISAMBUNGKAN");
        setText("direction", "WAIT");
        setText("scalp", "WAIT");
        setText("intraday", "WAIT");
    }
}

runAfiqAI();

setInterval(runAfiqAI, 30000);