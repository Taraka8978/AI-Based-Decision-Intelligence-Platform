import pandas as pd
import numpy as np
import os

# Ensure the parent directory or root has sample folder
os.makedirs("samples", exist_ok=True)

# 1. Generate Sales Performance Dataset
np.random.seed(42)
dates = pd.date_range(start="2025-01-01", end="2025-12-31", freq="D")
products = ["Product Alpha", "Product Beta", "Product Gamma", "Product Delta"]
regions = ["North", "South", "East", "West"]

sales_rows = []
for date in dates:
    # Generate 1-3 transactions per day
    for _ in range(np.random.randint(1, 4)):
        product = np.random.choice(products)
        region = np.random.choice(regions)
        volume = int(np.random.randint(5, 50))
        unit_price = {"Product Alpha": 120, "Product Beta": 85, "Product Gamma": 190, "Product Delta": 250}[product]
        unit_cost = {"Product Alpha": 70, "Product Beta": 50, "Product Gamma": 110, "Product Delta": 140}[product]
        
        revenue = volume * unit_price
        cost = volume * unit_cost
        
        sales_rows.append({
            "Date": date.strftime("%Y-%m-%d"),
            "Product": product,
            "Region": region,
            "Sales_Volume": volume,
            "Revenue": revenue,
            "Cost": cost,
            "Customer_Count": int(np.random.randint(1, 5))
        })

df_sales = pd.DataFrame(sales_rows)
df_sales.to_csv("samples/sales_performance.csv", index=False)
print("Created samples/sales_performance.csv")

# 2. Generate Customer Churn Dataset
churn_rows = []
for i in range(1, 251):
    tenure = int(np.random.randint(1, 72))
    monthly_charge = float(np.random.randint(29, 120) + np.random.choice([0.0, 0.49, 0.99]))
    total_charges = round(tenure * monthly_charge * np.random.uniform(0.9, 1.05), 2)
    support_calls = int(np.random.randint(0, 10))
    
    # Logic for churn likelihood
    churn_prob = 0.05
    if support_calls > 4:
        churn_prob += 0.40
    if tenure < 6:
        churn_prob += 0.25
    if monthly_charge > 90:
        churn_prob += 0.15
        
    churn_indicator = 1 if np.random.rand() < churn_prob else 0
    
    churn_rows.append({
        "Customer_ID": f"CUST_{1000 + i}",
        "Tenure_Months": tenure,
        "Monthly_Charge": monthly_charge,
        "Total_Charges": total_charges,
        "Support_Calls": support_calls,
        "Churn_Indicator": churn_indicator
    })

df_churn = pd.DataFrame(churn_rows)
df_churn.to_csv("samples/customer_churn.csv", index=False)
print("Created samples/customer_churn.csv")
