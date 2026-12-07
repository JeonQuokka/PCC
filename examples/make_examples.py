# 사용: python3 examples/make_examples.py examples
# 합성 예시 만들기 (실측 아님). 난수 시드 고정이라 다시 돌려도 같은 파일이 나옴.
import numpy as np, csv, sys, os
out = sys.argv[1]; rng = np.random.default_rng(20261208)
slope, phi = 1.40e-4, np.deg2rad(30.0)   # 가정한 참 기울기 (V/Vrms), 위상
V = np.round(np.arange(0.5, 10.01, 0.5), 3)
def sweep(V, path, noise=2e-7):
    S = slope * V + rng.normal(0, noise, V.size)
    Q = rng.normal(0, noise, V.size)
    X = S*np.cos(phi) - Q*np.sin(phi) + 3e-7; Y = S*np.sin(phi) + Q*np.cos(phi) - 2e-7
    with open(path, 'w', newline='') as f:
        w = csv.writer(f); w.writerow(['Voltage_Vrms', 'X_raw_Vrms', 'Y_raw_Vrms', 'R_EO_signed_Vrms'])
        for a, b, c, s in zip(V, X, Y, S): w.writerow([f'{a:.3f}', f'{b:.6e}', f'{c:.6e}', f'{s:.6e}'])
sweep(V, os.path.join(out, 'example_A_voltage_sweep.csv'))
th = np.arange(0, 361, 10.0); A, y0, xc, w = 1.40, 1.50, 20.0, 90.0
Vpd = y0 + A*np.sin(np.pi*(th-xc)/w) + rng.normal(0, 0.005, th.size)
with open(os.path.join(out, 'example_A_analyzer_sweep.csv'), 'w', newline='') as f:
    wr = csv.writer(f); wr.writerow(['Analyzer_deg', 'V_PD_V'])
    for a, b in zip(th, Vpd): wr.writerow([f'{a:.1f}', f'{b:.5f}'])
sweep(np.full(20, 1.0), os.path.join(out, 'example_C_constant_voltage.csv'))
print('done')
