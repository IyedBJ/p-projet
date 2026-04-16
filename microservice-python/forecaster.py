import sys
import json
import pandas as pd
import numpy as np
from sklearn.linear_model import LinearRegression
from datetime import datetime, timedelta

def forecast(data, n_months=6):
    if not data or len(data) < 2:
        return {
            "predictions": [],
            "alert": False,
            "reason": "Pas assez de données historiques pour une prévision fiable."
        }
    
    df = pd.DataFrame(data)
    df['month_dt'] = pd.to_datetime(df['month'])
    df = df.sort_values('month_dt')
    
    df['month_ordinal'] = df['month_dt'].map(datetime.toordinal)
    
    X = df[['month_ordinal']].values
    y_marge = df['rentabilite'].values
    y_cout = df['coutTotal'].values
    
    model_marge = LinearRegression()
    model_marge.fit(X, y_marge)
    
    model_cout = LinearRegression()
    model_cout.fit(X, y_cout)
    
    last_month = df['month_dt'].max()
    predictions = []
    alert = False
    reasons = []
    
    for i in range(1, n_months + 1):
        next_month = last_month + pd.DateOffset(months=i)
        next_ordinal = next_month.toordinal()
        
        pred_marge = model_marge.predict([[next_ordinal]])[0]
        pred_cout = model_cout.predict([[next_ordinal]])[0]
        
        predictions.append({
            "month": next_month.strftime('%Y-%m'),
            "predicted_rentabilite": round(float(pred_marge), 2),
            "predicted_cout": round(float(pred_cout), 2)
        })
        
        if pred_marge < 0:
            alert = True
            reasons.append(f"Marge négative prévue en {next_month.strftime('%B %Y')}")

    cost_trend = model_cout.coef_[0]
    if cost_trend > 0:
        pass

    return {
        "predictions": predictions,
        "alert": alert,
        "reasons": reasons,
        "trend": "up" if model_marge.coef_[0] > 0 else "down"
    }

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No data provided"}))
        sys.exit(1)
        
    try:
        input_data = json.loads(sys.argv[1])
        n_months = int(sys.argv[2]) if len(sys.argv) > 2 else 6
        result = forecast(input_data, n_months)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        sys.exit(1)
