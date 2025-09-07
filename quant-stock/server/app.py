from flask import Flask, jsonify, request
from flask_cors import CORS
import requests
import yfinance as yf
from yahoo_fin import stock_info as si

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

HEAD = {"User-Agent": "Mozilla/5.0"}

@app.get("/")
def health():
    return {"ok": True, "service": "quant-stock-api"}

# -------- Search: real Yahoo symbol search (any market) --------
@app.get("/api/search")
def search():
    q = (request.args.get("q") or "").strip()
    if not q:
        return jsonify({"ok": True, "data": []})
    url = "https://query2.finance.yahoo.com/v1/finance/search"
    try:
        r = requests.get(url, params={"q": q, "quotesCount": 12}, headers=HEAD, timeout=8)
        r.raise_for_status()
        quotes = r.json().get("quotes", [])
        out = []
        for x in quotes:
            sym = x.get("symbol")
            name = x.get("shortname") or x.get("longname") or sym
            exch = x.get("exchDisp") or x.get("exchange") or ""
            if sym and name:
                out.append({"symbol": sym, "shortname": name, "exchange": exch})
        return jsonify({"ok": True, "data": out})
    except Exception:
        u = q.upper()
        fallback = [
            {"symbol": u, "shortname": u, "exchange": "US"},
            {"symbol": f"{u}.NS", "shortname": u, "exchange": "NSE"},
            {"symbol": f"{u}.BO", "shortname": u, "exchange": "BSE"},
        ]
        return jsonify({"ok": True, "data": fallback})

# -------- Stock details: hybrid fetch (works for NSE/BSE too) --------
@app.get("/api/stock/<symbol>")
def stock_details(symbol):
    import math

    def _num(v):
        try:
            n = float(v)
            return n if math.isfinite(n) else None
        except:
            return None

    try:
        tkr = yf.Ticker(symbol)

        # yfinance info
        try:
            info = tkr.info or {}
        except Exception:
            info = {}

        # live price fallback
        price = _num(info.get("regularMarketPrice"))
        try:
            if price is None:
                from yahoo_fin import stock_info as si
                price = _num(si.get_live_price(symbol))
        except:
            pass

        # financials for graphs (sanitize NaN)
        revenue, profit, net_worth = [], [], []
        try:
            fin = tkr.financials
            if fin is not None and not fin.empty:
                cols = list(fin.columns)[-5:]
                years = [str(c.year) for c in cols]

                if "Total Revenue" in fin.index:
                    for y, c in zip(years, cols):
                        v = _num(fin.loc["Total Revenue", c])
                        if v is not None:
                            revenue.append({"year": y, "value": v})

                if "Gross Profit" in fin.index:
                    for y, c in zip(years, cols):
                        v = _num(fin.loc["Gross Profit", c])
                        if v is not None:
                            profit.append({"year": y, "value": v})

                if "Net Income" in fin.index:
                    for y, c in zip(years, cols):
                        v = _num(fin.loc["Net Income", c])
                        if v is not None:
                            net_worth.append({"year": y, "value": v})
        except:
            pass

        data = {
            "symbol": info.get("symbol", symbol),
            "longName": info.get("longName", symbol),
            "currency": info.get("currency", "INR"),
            "price": price,
            "change": _num(info.get("regularMarketChange")),
            "changePct": _num(info.get("regularMarketChangePercent")),
            "performance": {
                "todaysLow": _num(info.get("dayLow")),
                "todaysHigh": _num(info.get("dayHigh")),
                "week52Low": _num(info.get("fiftyTwoWeekLow")),
                "week52High": _num(info.get("fiftyTwoWeekHigh")),
                "openPrice": _num(info.get("regularMarketOpen")),
                "prevClose": _num(info.get("regularMarketPreviousClose")),
                "volume": _num(info.get("regularMarketVolume")),
            },
            "fundamentals": {
                "marketCap": _num(info.get("marketCap")),
                "roe": _num(info.get("returnOnEquity")),
                "peTTM": _num(info.get("trailingPE")),
                "epsTTM": _num(info.get("trailingEps")),
                "pbRatio": _num(info.get("priceToBook")),
                "divYield": _num(info.get("dividendYield")),
                "bookValue": _num(info.get("bookValue")),
                "debtToEquity": _num(info.get("debtToEquity")),
            },
            "financials": {
                "revenue": revenue,
                "profit": profit,
                "netWorth": net_worth
            }
        }

        return jsonify({"ok": True, "data": data})

    except Exception as e:
        return jsonify({"ok": False, "error": str(e)}), 500

    

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5174, debug=True)
