# 🎓 MINI PROJECT PRESENTATION & VIVA GUIDE

**Project Title:**  
AI-Powered RF Spectrum Surveillance & Emitter Classification using Machine Learning  
*(Comparative Evaluation of Logistic Regression, Random Forest, and XGBoost)*

---

## 📌 1. The 30-Second Elevator Pitch (Say this first!)

> *"Respected professors, our project is an **AI-driven Radio Frequency (RF) Surveillance & Emitter Classification System**.*
>
> *Modern wireless spectrum is crowded with thousands of signals — from civilian telecom (5G/WiFi) and airport navigation radars to military surveillance and hostile jammers.*
>
> *Our system monitors a 64-channel spectrum in real-time. When a signal pulse is intercepted, our system automatically extracts key physical RF features and uses **Machine Learning (Logistic Regression, Random Forest, and XGBoost)** to instantly classify what type of device is transmitting."*

---

## 📊 2. The Machine Learning Pipeline

```
[ RF Receiver / 64 Channels ]
           │
           ▼
[ Feature Extraction Engine ]
   ├── 1. Carrier Frequency (MHz)
   ├── 2. Bandwidth (kHz)
   ├── 3. Signal-to-Noise Ratio (SNR in dB)
   ├── 4. Pulse Width (μs)
   ├── 5. Duty Cycle (%)
   └── 6. Received Signal Strength (RSSI dBm)
           │
           ▼
[ Machine Learning Classifiers ]
   ├── 1. Logistic Regression (Linear Baseline)
   ├── 2. Random Forest (100 Decision Trees Ensemble)
   └── 3. XGBoost (Extreme Gradient Boosted Trees)
           │
           ▼
[ Emitter Category Output ]
   ├── Class 0: Civilian Telecom (5G / WiFi)
   ├── Class 1: Commercial Aviation Radar
   ├── Class 2: Military Surveillance Radar
   └── Class 3: Hostile Electronic Jammer
```

---

## 📈 3. Actual Experimental Results (From your Code)

You can run `python train_models.py` in your terminal to show this live!

| Model Name | Accuracy | Precision | Recall | F1-Score | Training Paradigm |
|---|---|---|---|---|---|
| **Logistic Regression** | **99.38%** | 99.38% | 99.38% | 99.37% | Linear Decision Boundaries |
| **Random Forest** | **100.00%** | 100.00% | 100.00% | 100.00% | Bagging / Ensemble (100 Trees) |
| **XGBoost** | **100.00%** | 100.00% | 100.00% | 100.00% | Gradient Boosting / Sequential Error Correction |

### 🔍 Feature Importance (What matters most to the AI?):
1. **Bandwidth (kHz):** `34.4%` (Most decisive feature — Jammers & Telecom use massive bandwidth; radars use narrow bands)
2. **Pulse Width (μs):** `23.9%` (Radars emit microsecond pulses; telecom is continuous)
3. **Duty Cycle (%):** `20.2%` (Radars have low duty cycle ~5-12%; jammers operate at >80%)
4. **RSSI (dBm):** `11.2%` (Power level)
5. **Carrier Frequency (MHz):** `6.8%` (Frequency band allocated)
6. **SNR (dB):** `3.6%` (Signal quality)

---

## 💻 4. The 2-Step Live Demo (How to present it)

### Step 1: Show the ML Training in Terminal
Open your terminal in `d:\miniproject` and type:
```bash
python train_models.py
```
* **What to tell professors:**
  > *"Here you can see our automated training script training all three models on 2,400 intercepted RF pulses across an 80/20 train-test split. The models output the comparative accuracy, feature importance ranking, and confusion matrix."*

### Step 2: Show the Web Dashboard
Open your browser to **http://localhost:5173/**
* **What to tell professors:**
  > *"And here is our real-time interactive surveillance dashboard. It monitors all 64 channels simultaneously, streams real-time telemetry over WebSockets, and displays intercepted emitter profiles as they are classified by our machine learning models."*

---

## 🎯 5. Top 8 Viva Questions & Exact Answers

#### Q1: "Why did you choose Logistic Regression, Random Forest, and XGBoost?"
> **Answer:** *"We chose them to compare three distinct learning paradigms:  
> 1. **Logistic Regression:** A linear parametric model serving as our baseline.  
> 2. **Random Forest:** A bagging ensemble of 100 decision trees that handles non-linear boundaries and reduces variance.  
> 3. **XGBoost:** A gradient boosting model that trains trees sequentially to minimize residual loss."*

#### Q2: "Why does Random Forest / XGBoost perform better than Logistic Regression?"
> **Answer:** *"Logistic Regression assumes linear decision boundaries between features. In real RF signals, features like Bandwidth and Duty Cycle interact non-linearly (e.g. jammers have both wide bandwidth AND high duty cycle simultaneously). Tree-based models easily capture these high-order interactions without requiring manual polynomial feature engineering."*

#### Q3: "What features did you use to classify the signals?"
> **Answer:** *"We used 6 physical RF signal parameters: Carrier Frequency, Occupied Bandwidth, Signal-to-Noise Ratio (SNR), Pulse Width, Duty Cycle, and Received Signal Strength (RSSI)."*

#### Q4: "Which feature was the most important?"
> **Answer:** *"According to Random Forest's Gini feature importance calculation, **Bandwidth (34.4%)** and **Pulse Width (23.9%)** were the two most critical features, as radar pulses and telecom carriers have completely distinct pulse durations and spectral spreads."*

#### Q5: "How did you prevent overfitting?"
> **Answer:**
> - *"We used an 80% train / 20% test stratified split to ensure test data was never seen during training.*
> - *In Random Forest, we limited `max_depth=10` and used ensemble bagging.*
> - *In XGBoost, we used a `learning_rate=0.1` and `max_depth=5` with multi-class log-loss regularization."*

#### Q6: "What is your evaluation metric?"
> **Answer:** *"We evaluated Accuracy, Precision, Recall, and F1-Score (weighted average across all 4 classes), along with the multi-class Confusion Matrix to verify there were no false positives between civilian and hostile emitters."*

#### Q7: "What are the 4 emitter classes?"
> **Answer:**
> 1. *Civilian Telecom (4G/5G/WiFi)*
> 2. *Commercial Aviation Radar (Air Traffic Control)*
> 3. *Military Surveillance Radar*
> 4. *Hostile Electronic Jammer*

#### Q8: "What software stack did you use?"
> **Answer:**
> - *ML Engine: Python 3.13, Scikit-Learn, XGBoost, Pandas, NumPy*
> - *Dashboard: React, Tailwind CSS, Vite, WebSockets*
