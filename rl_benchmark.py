"""
=============================================================================
COGNISCAN-EW: Reinforcement Learning & Cognitive Spectrum Scanning Benchmark
Algorithms Compared:
  1. Sequential Sweep (Baseline Blind Scan)
  2. Random Scan
  3. Greedy Probability Scan
  4. Multi-Armed Bandit (UCB1)
  5. Reinforcement Learning (Tabular Q-Learning)
  6. COGNISCAN-EW (Restless Multi-Armed Bandit + Bayesian Filter + Info Gain)
=============================================================================
"""

import math
import random
import numpy as np


def shannon_entropy(p: float) -> float:
    p = min(max(p, 1e-6), 1.0 - 1e-6)
    return -(p * math.log2(p) + (1.0 - p) * math.log2(1.0 - p))


def bayesian_update(prior: float, observed_hit: bool, pd: float = 0.92, pfa: float = 0.02) -> float:
    p = min(max(prior, 0.01), 0.99)
    if observed_hit:
        num = pd * p
        den = pd * p + pfa * (1.0 - p)
    else:
        num = (1.0 - pd) * p
        den = (1.0 - pd) * p + (1.0 - pfa) * (1.0 - p)
    return min(max(num / max(1e-9, den), 0.01), 0.99)


def expected_information_gain(prior: float, pd: float = 0.92, pfa: float = 0.02) -> float:
    p = min(max(prior, 0.01), 0.99)
    h_cur = shannon_entropy(p)
    p_hit = pd * p + pfa * (1.0 - p)
    p_miss = 1.0 - p_hit
    h_post = p_hit * shannon_entropy(bayesian_update(p, True, pd, pfa)) + \
             p_miss * shannon_entropy(bayesian_update(p, False, pd, pfa))
    return max(0.0, h_cur - h_post)


def generate_rf_environment(num_slots=200, num_bands=64, num_emitters=6, seed=42):
    rng = np.random.default_rng(seed)
    gt = np.zeros((num_slots, num_bands), dtype=bool)
    positions = [int((i * 9 + 2) % num_bands) for i in range(num_emitters)]
    hop_probs = [0.1, 0.25, 0.85, 0.5, 0.9, 0.7][:num_emitters]

    for t in range(num_slots):
        for e in range(num_emitters):
            if rng.random() < hop_probs[e]:
                positions[e] = int((positions[e] + rng.integers(1, 6)) % num_bands)
            if t % (2 + (e % 3)) != 0:
                gt[t, positions[e]] = True
    return gt


def evaluate_policy(name: str, gt: np.ndarray, pick_fn, update_fn=None, pd=0.92, pfa=0.02, seed=42):
    rng = random.Random(seed)
    num_slots, num_bands = gt.shape
    hits = 0
    misses = 0
    false_alarms = 0
    reward = 0.0
    last_hit = -1
    intervals = []
    visited = set()

    for t in range(num_slots):
        b = pick_fn(t)
        visited.add(b)
        is_tx = bool(gt[t, b])
        hit = is_tx and (rng.random() < pd)
        fa = (not is_tx) and (rng.random() < pfa)

        if hit:
            hits += 1
            reward += 1.2
            if last_hit >= 0:
                intervals.append(t - last_hit)
            last_hit = t
        elif fa:
            false_alarms += 1
            reward -= 0.4
        else:
            if is_tx:
                misses += 1
            reward -= 0.05

        if update_fn is not None:
            update_fn(t, b, hit or fa, hit)

    total_gt = int(gt.sum())
    avg_lat = sum(intervals) / len(intervals) if intervals else num_slots / max(1, hits)
    return {
        "Strategy": name,
        "Pd (%)": f"{(hits / max(1, hits + misses)) * 100:.1f}%",
        "Pfa (%)": f"{(false_alarms / num_slots) * 100:.2f}%",
        "Intercept Ratio": f"{(hits / max(1, total_gt)) * 100:.1f}%",
        "Avg Latency": f"{avg_lat:.2f} slots",
        "Reward": f"{reward:.1f}",
        "Coverage": f"{(len(visited) / num_bands) * 100:.1f}%",
    }


def main():
    num_slots = 200
    num_bands = 64
    gt = generate_rf_environment(num_slots=num_slots, num_bands=num_bands, num_emitters=6, seed=42)

    print("=" * 88)
    print(" COGNISCAN-EW: REINFORCEMENT LEARNING BENCHMARK (200 TIME SLOTS, 64 RF BANDS)")
    print("=" * 88)

    results = []

    # 1. Sequential Sweep
    results.append(evaluate_policy("Sequential Sweep", gt, lambda t: t % num_bands))

    # 2. Random Scan
    rand_rng = random.Random(7)
    results.append(evaluate_policy("Random Scan", gt, lambda t: rand_rng.randrange(num_bands)))

    # 3. Greedy Probability
    g_probs = [0.2] * num_bands
    results.append(evaluate_policy(
        "Greedy Probability",
        gt,
        lambda t: int(np.argmax(g_probs)),
        lambda t, b, obs, _: g_probs.__setitem__(b, min(0.95, g_probs[b] + 0.15) if obs else max(0.05, g_probs[b] * 0.85))
    ))

    # 4. Bandit Scheduler (UCB1)
    ucb_n = [0] * num_bands
    ucb_v = [0.0] * num_bands

    def pick_ucb1(t):
        for i in range(num_bands):
            if ucb_n[i] == 0:
                return i
        scores = [ucb_v[i] + math.sqrt(2.0 * math.log(t + 1) / ucb_n[i]) for i in range(num_bands)]
        return int(np.argmax(scores))

    def upd_ucb1(t, b, obs, _):
        ucb_n[b] += 1
        r = 1.0 if obs else 0.0
        ucb_v[b] += (r - ucb_v[b]) / ucb_n[b]

    results.append(evaluate_policy("Bandit Scheduler (UCB1)", gt, pick_ucb1, upd_ucb1))

    # 5. RL Scheduler (Q-Learning)
    q_vals = [0.3] * num_bands
    ql_rng = random.Random(99)

    def pick_ql(t):
        if ql_rng.random() < 0.2:
            return ql_rng.randrange(num_bands)
        return int(np.argmax(q_vals))

    def upd_ql(t, b, obs, _):
        r = 1.0 if obs else -0.1
        q_vals[b] = q_vals[b] + 0.2 * (r + 0.85 * max(q_vals) - q_vals[b])

    results.append(evaluate_policy("RL Scheduler (Q-Learning)", gt, pick_ql, upd_ql))

    # 6. COGNISCAN-EW (RMAB + Bayesian Belief + Shannon IG + Markov Transitions)
    belief = [0.2] * num_bands
    transitions = np.zeros((num_bands, num_bands), dtype=float)
    prev_hit = [-1]

    def pick_cogniscan(t):
        utilities = []
        for i in range(num_bands):
            ig = expected_information_gain(belief[i])
            markov_boost = (transitions[prev_hit[0], i] * 0.12) if prev_hit[0] >= 0 else 0.0
            utilities.append(0.55 * belief[i] + 0.45 * ig + markov_boost)
        return int(np.argmax(utilities))

    def upd_cogniscan(t, b, obs, true_hit):
        for i in range(num_bands):
            if i != b:
                belief[i] = min(max(belief[i] * 0.98 + 0.18 * 0.02, 0.02), 0.98)
        belief[b] = bayesian_update(belief[b], obs)
        if true_hit:
            if prev_hit[0] >= 0 and prev_hit[0] != b:
                transitions[prev_hit[0], b] += 1.0
            prev_hit[0] = b

    results.append(evaluate_policy("COGNISCAN-EW (RMAB AI)", gt, pick_cogniscan, upd_cogniscan))

    # Print formatted table
    headers = list(results[0].keys())
    widths = [max(len(h), max(len(str(r[h])) for r in results)) for h in headers]
    fmt = "  ".join(f"{{:<{w}}}" for w in widths)
    print(fmt.format(*headers))
    print("-" * 88)
    for r in results:
        print(fmt.format(*(str(r[h]) for h in headers)))
    print("=" * 88)


if __name__ == "__main__":
    main()
