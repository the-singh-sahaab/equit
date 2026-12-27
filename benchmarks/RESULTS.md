# CPU speech measurements
Snapshot of recorded rows. Each pair is median / 95th percentile, nearest rank. At ten trials the 95th percentile is the maximum. Incomplete groups are provisional. Browser trials overlapped other work, including other models and builds; compare directionally. These are preparation times, not audible startup. See TESTING-RESULTS.md for limits.

## Speech generation
Cold: new inference session in a reused browser page with local bytes served over loopback, or new system speech object. Warm: same instance. Ready includes load plus synthesis. RTF = synthesis seconds per audio second.

| File / engine | Input | State | n | Load ms | Generate ms | Ready ms | Audio s | RTF |
|---|---|---|---:|---:|---:|---:|---:|---:|
| native.json / David | short | cold | 10 | 86.4038 / 849.3565 | 30.6885 / 160.902 | 119.8864 / 1010.2585 | 4.5085 / 4.5085 | 0.0068 / 0.0357 |
| native.json / David | short | warm | 10 | 0.0108 / 86.815 | 27.5013 / 32.8951 | 28.9244 / 114.3163 | 4.5085 / 4.5085 | 0.0061 / 0.0073 |
| native.json / David | long | cold | 10 | 83.1543 / 93.3291 | 119.1401 / 165.5026 | 207.15 / 258.8317 | 20.8456 / 20.8456 | 0.0057 / 0.0079 |
| native.json / David | long | warm | 10 | 0.005 / 76.0706 | 97.6076 / 110.6386 | 97.6133 / 186.7092 | 20.8456 / 20.8456 | 0.0047 / 0.0053 |
| native.json / David | code | cold | 10 | 74.3736 / 86.9379 | 45.8533 / 81.6193 | 121.7921 / 163.768 | 8.3388 / 8.3388 | 0.0055 / 0.0098 |
| native.json / David | code | warm | 10 | 0.0049 / 76.6524 | 39.9569 / 50.3808 | 39.9611 / 119.5018 | 8.3388 / 8.3388 | 0.0048 / 0.006 |
| native.json / David | mixed | cold | 10 | 80.9427 / 86.6303 | 77.7075 / 91.9453 | 158.1376 / 169.4233 | 10.7478 / 10.7478 | 0.0072 / 0.0086 |
| native.json / David | mixed | warm | 10 | 0.0057 / 79.033 | 69.7323 / 87.236 | 69.7388 / 166.269 | 10.7478 / 10.7478 | 0.0065 / 0.0081 |
| run-1798355722143.jsonl (1T, all) / quantized | short | cold | 10 | 2581.7 / 5911.4 | 11037.5 / 12942.9 | 14137.7 / 16948.9 | 4.3 / 4.3 | 2.5669 / 3.01 |
| run-1798355722143.jsonl (1T, all) / quantized | short | warm | 10 | 0 / 0 | 9305.9 / 10569.2 | 9305.9 / 10569.2 | 4.3 / 4.3 | 2.1642 / 2.458 |
| run-1798355722143.jsonl (1T, all) / quantized | long | cold | 10 | 2133.5 / 5746.3 | 46613.6 / 55018.2 | 49273.1 / 60764.5 | 19.675 / 19.675 | 2.3692 / 2.7964 |
| run-1798355722143.jsonl (1T, all) / quantized | long | warm | 10 | 0 / 0.1 | 63422 / 76278.8 | 63422 / 76278.9 | 19.675 / 19.675 | 3.2235 / 3.8769 |
| run-1798355722143.jsonl (1T, all) / quantized | code | cold | 10 | 3418.8 / 7889.7 | 15457.8 / 17211.1 | 19395 / 24449.2 | 4.65 / 4.65 | 3.3243 / 3.7013 |
| run-1798355722143.jsonl (1T, all) / quantized | code | warm | 10 | 0 / 0 | 11686.5 / 13705.3 | 11686.5 / 13705.3 | 4.65 / 4.65 | 2.5132 / 2.9474 |
| run-1798355722143.jsonl (1T, all) / quantized | mixed | cold | 10 | 2304.6 / 2754.5 | 22254.3 / 26179.2 | 24655.3 / 28831.6 | 8.6 / 8.6 | 2.5877 / 3.0441 |
| run-1798355722143.jsonl (1T, all) / quantized | mixed | warm | 10 | 0 / 0 | 20975.9 / 23684.5 | 20975.9 / 23684.5 | 8.6 / 8.6 | 2.4391 / 2.754 |
| run-1798355722143.jsonl (1T, all) / piper | short | cold | 10 | 4407.7 / 8296.7 | 1399.4 / 2018.8 | 5845.8 / 10315.5 | 3.808 / 3.808 | 0.3675 / 0.5301 |
| run-1798355722143.jsonl (1T, all) / piper | short | warm | 10 | 0 / 0 | 1352.1 / 1442.2 | 1352.1 / 1442.2 | 3.744 / 3.84 | 0.354 / 0.3971 |
| run-1798355722143.jsonl (1T, all) / piper | long | cold | 10 | 3860.5 / 4344.4 | 5849.3 / 5952.9 | 9671.6 / 10292.8 | 16.832 / 16.832 | 0.3475 / 0.3537 |
| run-1798355722143.jsonl (1T, all) / piper | long | warm | 10 | 0 / 0 | 5881.7 / 7211.1 | 5881.7 / 7211.1 | 16.864 / 17.28 | 0.3459 / 0.4305 |
| run-1798355722143.jsonl (1T, all) / piper | code | cold | 10 | 3955 / 4675.7 | 1402.1 / 1768.1 | 5354.5 / 6443.8 | 4.384 / 4.384 | 0.3198 / 0.4033 |
| run-1798355722143.jsonl (1T, all) / piper | code | warm | 10 | 0 / 0 | 1386.1 / 1447.6 | 1386.1 / 1447.6 | 4.336 / 4.4 | 0.326 / 0.3296 |
| run-1798355722143.jsonl (1T, all) / piper | mixed | cold | 10 | 3966.9 / 5656.4 | 2265.1 / 2455.1 | 6322.4 / 8111.5 | 6.896 / 6.896 | 0.3285 / 0.356 |
| run-1798355722143.jsonl (1T, all) / piper | mixed | warm | 10 | 0 / 0 | 2390.1 / 2691.2 | 2390.1 / 2691.2 | 7.152 / 7.344 | 0.3313 / 0.3763 |
| run-1798355722143.jsonl (1T, all) / fp16 | short | cold | 10 | 3765 / 12217.3 | 19233.9 / 22071.5 | 23514.6 / 32972.3 | 4.325 / 4.325 | 4.4471 / 5.1032 |
| run-1798355722143.jsonl (1T, all) / fp16 | short | warm | 10 | 0 / 0 | 18189.9 / 18947.1 | 18189.9 / 18947.1 | 4.325 / 4.325 | 4.2058 / 4.3808 |
| run-1798355722143.jsonl (1T, all) / fp16 | long | cold | 10 | 3432.8 / 7697.7 | 83401.1 / 96454.5 | 87060.8 / 100643.8 | 19.7 / 19.7 | 4.2336 / 4.8962 |
| run-1798355722143.jsonl (1T, all) / fp16 | long | warm | 10 | 0 / 0 | 83740.7 / 84680.5 | 83740.7 / 84680.5 | 19.7 / 19.7 | 4.2508 / 4.2985 |
| run-1798355722143.jsonl (1T, all) / fp16 | code | cold | 10 | 3360.4 / 7500.8 | 19505.9 / 21067.6 | 22844.1 / 28389.9 | 4.65 / 4.65 | 4.1948 / 4.5307 |
| run-1798355722143.jsonl (1T, all) / fp16 | code | warm | 10 | 0 / 0 | 19007.6 / 20012.9 | 19007.6 / 20012.9 | 4.65 / 4.65 | 4.0877 / 4.3038 |
| run-1798355722143.jsonl (1T, all) / fp16 | mixed | cold | 10 | 3441.8 / 7456.1 | 36129.8 / 38404.1 | 39572.4 / 44709.6 | 8.65 / 8.65 | 4.1769 / 4.4398 |
| run-1798355722143.jsonl (1T, all) / fp16 | mixed | warm | 10 | 0 / 0 | 35813.7 / 36070.5 | 35813.7 / 36070.5 | 8.65 / 8.65 | 4.1403 / 4.17 |
| run-1798355782479.jsonl (1T, all) / piper | short | cold | 10 | 4558.1 / 8609.5 | 1323.4 / 2124.1 | 5847.8 / 10733.6 | 3.536 / 3.536 | 0.3743 / 0.6007 |
| run-1798355782479.jsonl (1T, all) / piper | short | warm | 10 | 0 / 0 | 1259.1 / 1603.7 | 1259.1 / 1603.7 | 3.728 / 3.856 | 0.3432 / 0.4159 |
| run-1798355782479.jsonl (1T, all) / piper | long | cold | 10 | 3893.3 / 5490.3 | 5875.5 / 6121.4 | 9797.2 / 11570.7 | 16.656 / 16.656 | 0.3528 / 0.3675 |
| run-1798355782479.jsonl (1T, all) / piper | long | warm | 10 | 0 / 0.1 | 5966.7 / 6579.3 | 5966.7 / 6579.3 | 16.976 / 17.2 | 0.3536 / 0.3962 |
| run-1798355782479.jsonl (1T, all) / piper | code | cold | 10 | 4122.7 / 6030.2 | 1417.8 / 1535.6 | 5634.4 / 7515.8 | 4.352 / 4.352 | 0.3258 / 0.3528 |
| run-1798355782479.jsonl (1T, all) / piper | code | warm | 10 | 0 / 0.1 | 1458.5 / 1615.6 | 1458.5 / 1615.7 | 4.368 / 4.512 | 0.3248 / 0.3632 |
| run-1798355782479.jsonl (1T, all) / piper | mixed | cold | 10 | 4230.2 / 7232.8 | 2362.3 / 2756.4 | 6762 / 9841.6 | 6.784 / 6.784 | 0.3482 / 0.4063 |
| run-1798355782479.jsonl (1T, all) / piper | mixed | warm | 10 | 0 / 0 | 2446.5 / 2761.6 | 2446.5 / 2761.6 | 7.024 / 7.344 | 0.344 / 0.4042 |
| run-1798356020104.jsonl (1T, all) / fp16 | short | cold | 10 | 5709.6 / 11288.1 | 19527.6 / 23131.5 | 24525.8 / 34419.6 | 4.325 / 4.325 | 4.5151 / 5.3483 |
| run-1798356020104.jsonl (1T, all) / fp16 | short | warm | 10 | 0 / 0 | 19581.6 / 22354.7 | 19581.6 / 22354.7 | 4.325 / 4.325 | 4.5275 / 5.1687 |
| run-1798357551906.jsonl (1T, all) / piper | short | cold | 1 | 5696.2 / 5696.2 | 1941.7 / 1941.7 | 7637.9 / 7637.9 | 3.776 / 3.776 | 0.5142 / 0.5142 |
| run-1798357551906.jsonl (1T, all) / piper | short | warm | 1 | 0 / 0 | 1396.8 / 1396.8 | 1396.8 / 1396.8 | 3.808 / 3.808 | 0.3668 / 0.3668 |
| run-1798357564574.jsonl (1T, all) / quantized | short | cold | 1 | 3311.9 / 3311.9 | 11918.3 / 11918.3 | 15230.2 / 15230.2 | 4.3 / 4.3 | 2.7717 / 2.7717 |
| run-1798357564574.jsonl (1T, all) / quantized | short | warm | 1 | 0 / 0 | 12008.3 / 12008.3 | 12008.3 / 12008.3 | 4.3 / 4.3 | 2.7926 / 2.7926 |
| run-1798357593727.jsonl (4T, all) / piper | short | cold | 3 | 6262.7 / 7672.31 | 956.48 / 1184.69 | 7219.18 / 8857 | 3.696 / 3.696 | 0.2588 / 0.3205 |
| run-1798357593727.jsonl (4T, all) / piper | short | warm | 3 | 0 / 0 | 606.83 / 676.98 | 606.83 / 676.98 | 3.728 / 3.856 | 0.1663 / 0.1816 |
| run-1798357597170.jsonl (1T, all) / fp16 | short | cold | 1 | 10250.4 / 10250.4 | 22660.8 / 22660.8 | 32911.2 / 32911.2 | 4.325 / 4.325 | 5.2395 / 5.2395 |
| run-1798357597170.jsonl (1T, all) / fp16 | short | warm | 1 | 0 / 0 | 21644.7 / 21644.7 | 21644.7 / 21644.7 | 4.325 / 4.325 | 5.0046 / 5.0046 |
| run-1798357633338.jsonl (4T, all) / piper | short | cold | 10 | 4488.955 / 6163.985 | 532.66 / 1153.365 | 5076.83 / 7317.35 | 3.744 / 3.744 | 0.1423 / 0.3081 |
| run-1798357633338.jsonl (4T, all) / piper | short | warm | 10 | 0 / 0.01 | 582.435 / 723.69 | 582.435 / 723.69 | 3.68 / 3.888 | 0.151 / 0.1967 |
| run-1798357966543.jsonl (4T, disabled) / piper | short | cold | 3 | 4845.34 / 5700.695 | 782.59 / 1102.56 | 5627.93 / 6803.255 | 3.84 / 3.84 | 0.2038 / 0.2871 |
| run-1798357966543.jsonl (4T, disabled) / piper | short | warm | 3 | 0.005 / 0.005 | 505.465 / 539.515 | 505.47 / 539.515 | 3.664 / 3.696 | 0.138 / 0.1485 |

## Chrome native speech, local David, network disabled
Browser start event; no access to raw samples or synthesis wall time. One sequence of 20 utterances per case, no engine reload.

- short (20): 65.7 / 119.4 ms
- long (20): 61.8 / 91.4 ms
- code (20): 61 / 103 ms
- mixed (20): 57.9 / 79.8 ms

## Browser seeks
Times from slider change to browser playing event in milliseconds. One initial start per run.

- seek-1798356740529.jsonl, Chrome 159.0.8154.113, cached (10): 60.4 / 103.6 ms
- seek-1798356740529.jsonl, Chrome 159.0.8154.113, uncached (10): 4735 / 7197.7 ms
- seek-1798357738067.jsonl, Chrome 159.0.8154.113, cached (10): 61.1 / 102.605 ms
- seek-1798357738067.jsonl, Chrome 159.0.8154.113, uncached (10): 1185.09 / 1291.68 ms

## Extension startup
Click to first detected audio signal above 0.001 amplitude, measured with Web Audio before muted output. Cold clicks follow a reload; warm clicks wait for the worker. Asset install excluded.

- startup-1798357852243.jsonl, Chrome 161.0.8219.4, cold (10): 6837.18 / 8146.355 ms
- startup-1798357852243.jsonl, Chrome 161.0.8219.4, warm (10): 844.315 / 899.53 ms
- startup-1798360532797.jsonl, Chrome 161.0.8219.4, cold (10): 4989.07 / 6573.845 ms
  - Worker startup and cached file reads: 372.745 / 506.82 ms. Model setup: 3795.405 / 5295.08 ms.
  - First passage generation: 796.155 / 1082.155 ms. Returned audio to detected signal: 70.995 / 113.395 ms.
- startup-1798360532797.jsonl, Chrome 161.0.8219.4, warm (10): 776.325 / 846.98 ms
  - Worker startup and cached file reads: 345.97 / 422.835 ms. Model setup: 3751.805 / 3971.155 ms.
  - First passage generation: 707.25 / 770.5 ms. Returned audio to detected signal: 68.735 / 81.195 ms.

Worker and read time runs from the initialization request to the last byte progress event. Model setup includes verifying the small configuration file and initializing the runtime and model. These stages can start before the click. Each percentile is computed separately; do not sum them.

## Sustained playback at selected 2× speed
Only complete 30-minute trials are summarized. A gap counts when the interval from ended to playing exceeds 250 ms. Completed audio excludes the last partial passage.

- soak-1798356757388.jsonl: 675 starts, 262 gaps (223.37 s), 3016.83 s completed in 1800.48 s. Rate check unavailable.
- soak-1798358632947.jsonl: 776 starts, 0 gaps (0.00 s), 3468.35 s completed in 1800.71 s. Unexpected play rates: 0.
- soak-1798361159271.jsonl: 778 starts, 0 gaps (0.00 s), 3475.34 s completed in 1800.14 s. Unexpected play rates: 0.
  - Worker time including audio encoding: 403.11 s for 3516.08 s generated across 786 passages including lookahead. Aggregate RTF 0.1146.

## Downloads
First successful measurements only; cached reads excluded.

- onnx/model_quantized.onnx: 92361116 bytes in 25303 ms
- voices/af_heart.bin: 522240 bytes in 339 ms
- voices/af_bella.bin: 522240 bytes in 261 ms
- tokenizer.json: 3497 bytes in 155 ms
- model_fp16.onnx: 163234740 bytes in 38160 ms
- en_US-lessac-low.onnx: 63201294 bytes in 18107 ms
- en_US-lessac-low.onnx.json: 4882 bytes in 220 ms
