"""
=============================================================================
COGNISCAN-EW: Machine Learning Signal & Emitter Classification Pipeline
Algorithms: Logistic Regression vs. Random Forest vs. XGBoost
=============================================================================
"""

import numpy as np
import pandas as pd
import json
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from xgboost import XGBClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix, classification_report

def generate_synthetic_rf_dataset(n_samples=2500, random_state=42):
    """
    Generates realistic RF pulse interception dataset across 4 emitter classes.
    Features:
      1. frequency_mhz  - Carrier frequency
      2. bandwidth_khz  - Occupied bandwidth
      3. snr_db         - Signal to Noise Ratio
      4. pulse_width_us - Pulse duration
      5. duty_cycle_pct - Transmission active ratio
      6. rssi_dbm       - Received signal strength
    """
    np.random.seed(random_state)
    samples_per_class = n_samples // 4

    data = []

    # Class 0: Civilian Telecom (4G / 5G / WiFi)
    # Characteristics: Wide bandwidth, continuous/high duty cycle, moderate SNR, high freq
    f0 = np.random.normal(2400, 150, samples_per_class)
    bw0 = np.random.normal(20000, 3000, samples_per_class)
    snr0 = np.random.normal(12, 4, samples_per_class)
    pw0 = np.random.normal(50, 10, samples_per_class)
    dc0 = np.random.normal(65, 10, samples_per_class)
    rssi0 = np.random.normal(-65, 8, samples_per_class)
    y0 = np.zeros(samples_per_class)

    # Class 1: Commercial Aviation Radar (ATC / Weather Radar)
    # Characteristics: Periodic pulses, low duty cycle, high peak power, narrow band
    f1 = np.random.normal(1250, 80, samples_per_class)
    bw1 = np.random.normal(1500, 300, samples_per_class)
    snr1 = np.random.normal(18, 5, samples_per_class)
    pw1 = np.random.normal(5, 1.5, samples_per_class)
    dc1 = np.random.normal(5, 1.5, samples_per_class)
    rssi1 = np.random.normal(-50, 6, samples_per_class)
    y1 = np.ones(samples_per_class)

    # Class 2: Military Surveillance Radar
    # Characteristics: Agile frequency hopping, high SNR, narrow pulse, variable duty
    f2 = np.random.normal(1800, 350, samples_per_class)
    bw2 = np.random.normal(5000, 1200, samples_per_class)
    snr2 = np.random.normal(24, 6, samples_per_class)
    pw2 = np.random.normal(1.2, 0.5, samples_per_class)
    dc2 = np.random.normal(12, 3, samples_per_class)
    rssi2 = np.random.normal(-40, 7, samples_per_class)
    y2 = np.full(samples_per_class, 2)

    # Class 3: Hostile Electronic Jammer
    # Characteristics: High continuous RF noise, wideband, massive duty cycle, low SNR variance
    f3 = np.random.normal(1600, 400, samples_per_class)
    bw3 = np.random.normal(45000, 5000, samples_per_class)
    snr3 = np.random.normal(28, 4, samples_per_class)
    pw3 = np.random.normal(90, 10, samples_per_class)
    dc3 = np.random.normal(85, 8, samples_per_class)
    rssi3 = np.random.normal(-32, 5, samples_per_class)
    y3 = np.full(samples_per_class, 3)

    X = np.vstack([
        np.column_stack([f0, bw0, snr0, pw0, dc0, rssi0]),
        np.column_stack([f1, bw1, snr1, pw1, dc1, rssi1]),
        np.column_stack([f2, bw2, snr2, pw2, dc2, rssi2]),
        np.column_stack([f3, bw3, snr3, pw3, dc3, rssi3])
    ])
    y = np.concatenate([y0, y1, y2, y3])

    feature_names = ['frequency_mhz', 'bandwidth_khz', 'snr_db', 'pulse_width_us', 'duty_cycle_pct', 'rssi_dbm']
    df = pd.DataFrame(X, columns=feature_names)
    df['target'] = y.astype(int)
    return df, feature_names

def main():
    print("=" * 75)
    print(" COGNISCAN-EW: RF EMITTER CLASSIFICATION BENCHMARK")
    print(" Comparative Evaluation: Logistic Regression vs Random Forest vs XGBoost")
    print("=" * 75)

    df, feature_names = generate_synthetic_rf_dataset(n_samples=2400)
    class_labels = ['Civilian Telecom', 'Aviation Radar', 'Military Radar', 'Hostile Jammer']

    print(f"\n[+] Total Intercepted Signal Pulses: {len(df)}")
    print(f"[+] Feature Vector: {feature_names}")
    print(f"[+] Target Classes: {class_labels}\n")

    X = df[feature_names]
    y = df['target']

    # 80% Train, 20% Test Split
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.20, random_state=42, stratify=y)

    # Standard Scaler for Logistic Regression
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    # -------------------------------------------------------------
    # 1. LOGISTIC REGRESSION (Baseline Linear Model)
    # -------------------------------------------------------------
    print("[1/3] Training Logistic Regression...")
    lr = LogisticRegression(max_iter=1000, random_state=42)
    lr.fit(X_train_scaled, y_train)
    y_pred_lr = lr.predict(X_test_scaled)

    # -------------------------------------------------------------
    # 2. RANDOM FOREST CLASSIFIER (Ensemble of Trees)
    # -------------------------------------------------------------
    print("[2/3] Training Random Forest (100 Trees)...")
    rf = RandomForestClassifier(n_estimators=100, max_depth=10, random_state=42)
    rf.fit(X_train, y_train)
    y_pred_rf = rf.predict(X_test)

    # -------------------------------------------------------------
    # 3. XGBOOST CLASSIFIER (Gradient Boosted Decision Trees)
    # -------------------------------------------------------------
    print("[3/3] Training XGBoost (Extreme Gradient Boosting)...")
    xgb = XGBClassifier(n_estimators=100, max_depth=5, learning_rate=0.1, eval_metric='mlogloss', random_state=42)
    xgb.fit(X_train, y_train)
    y_pred_xgb = xgb.predict(X_test)

    # Compute Metrics
    models = {
        'Logistic Regression': (y_pred_lr, lr),
        'Random Forest': (y_pred_rf, rf),
        'XGBoost': (y_pred_xgb, xgb),
    }

    results = []
    for name, (pred, model) in models.items():
        acc = accuracy_score(y_test, pred)
        prec = precision_score(y_test, pred, average='weighted')
        rec = recall_score(y_test, pred, average='weighted')
        f1 = f1_score(y_test, pred, average='weighted')
        results.append({
            'Model': name,
            'Accuracy': f"{acc * 100:.2f}%",
            'Precision': f"{prec * 100:.2f}%",
            'Recall': f"{rec * 100:.2f}%",
            'F1-Score': f"{f1 * 100:.2f}%",
            '_acc_num': acc,
        })

    # Display Comparison Table
    print("\n" + "=" * 75)
    print(" MODEL PERFORMANCE COMPARISON")
    print("=" * 75)
    res_df = pd.DataFrame(results)[['Model', 'Accuracy', 'Precision', 'Recall', 'F1-Score']]
    print(res_df.to_string(index=False))
    print("=" * 75)

    # Feature Importance from Random Forest
    rf_feat_imp = pd.Series(rf.feature_importances_, index=feature_names).sort_values(ascending=False)
    print("\n[+] RANDOM FOREST FEATURE IMPORTANCE RANKING:")
    for feat, imp in rf_feat_imp.items():
        bar = "█" * int(imp * 35)
        print(f"  {feat:20s}: {imp * 100:5.1f}%  {bar}")

    # Confusion Matrix for Best Model (Random Forest / XGBoost)
    cm_rf = confusion_matrix(y_test, y_pred_rf)
    print("\n[+] RANDOM FOREST CONFUSION MATRIX (Test Set):")
    print(f"  {'Predicted ->':<16} " + "  ".join([f"{c[:10]:>10}" for c in class_labels]))
    for idx, row in enumerate(cm_rf):
        print(f"  Actual {class_labels[idx][:10]:<10}: " + "  ".join([f"{val:>10}" for val in row]))

    # Export results as JSON for the web UI to display
    export_payload = {
        'comparison': results,
        'feature_importance': {k: float(v) for k, v in rf_feat_imp.items()},
        'classes': class_labels,
        'confusion_matrix_rf': cm_rf.tolist(),
        'dataset_summary': {
            'total_samples': len(df),
            'train_samples': len(X_train),
            'test_samples': len(X_test),
            'features': feature_names
        }
    }
    with open('d:/miniproject/ml_results.json', 'w') as f:
        json.dump(export_payload, f, indent=2)
    print("\n[✓] Exported model metrics to 'd:/miniproject/ml_results.json' for Web UI integration.")
    print("=" * 75)

if __name__ == '__main__':
    main()
