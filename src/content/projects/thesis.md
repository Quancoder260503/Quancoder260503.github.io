---
title: Fast Diffusion Sampling for Stochastic Human Motion Prediction
summary: My honours thesis. A single-stage diffusion model that predicts a diverse set of future human motions in as few as 6 network evaluations per sample, matching the best baseline accuracy on Human3.6M.
date: 2026-11-01
tags: [Thesis, Diffusion models, Human motion prediction, DPM-Solver]
featured: true
repo: https://github.com/Quancoder260503/Human-Pose-Forecasting
notice: The full thesis is not published on this site. Until I have confirmed the university's policy on publishing assessed work, I have chosen to keep it offline in line with academic integrity requirements. The source code is publicly available, and the poster below summarises the method and results.
header: { file: /images/headers/human-pose-forecasting.webp, veil: 0.0, position: top }
preview:
  file: /projects/thesis/demo.gif
  caption: Human3.6M, "Phoning". The observed context on the left, then the ground truth and futures sampled by the model.
documents:
  - title: Poster
    file: /projects/thesis/poster.png
---

Honours thesis, School of Computing, Australian National University (2026), supervised by
Prof. Stephen Gould. Thesis title: *Towards Reliable Stochastic Human Motion Prediction by
Improving Probabilistic Diffusion Models*.

## The problem

Given a short history of 3D poses, a predictor should produce several plausible futures rather than
a single average guess, since the same past can continue in many ways. Diffusion models capture this
distribution well but typically need 10 to 100 network evaluations for each sample, which is too slow
for settings such as autonomous driving, human–robot collaboration and AR/VR.

## The approach

- **Frequency-domain denoiser.** The observed and future frames are treated as one sequence, mapped
  to their lowest DCT coefficients, and denoised by a Diffusion Transformer with Squeeze-and-Excitation
  and a graph-convolutional refinement over the skeleton. Training is a single stage.
- **Few-step ODE sampling.** Samples are drawn by solving the probability flow ODE with DPM-Solver,
  including the data-prediction variant, whose order-$k$ convergence the thesis proves for this setting.
- **Masking.** After every solver step, the observed frames are restored at the current noise level, so
  the prediction stays consistent with the past at no extra network cost.

## Results

![Accuracy (ADE) and realism (FID) against network evaluations per sample on Human3.6M, compared with published baselines](/projects/thesis/cost_accuracy.png)

On Human3.6M, the model matches the best baseline accuracy (ADE) with 6 network evaluations per
sample, compared with 10 for CoMusion and 100 for HumanMAC, and its realism (FID) is in line with the
strongest baselines. The [GitHub repository](https://github.com/Quancoder260503/Human-Pose-Forecasting) has the full results table, installation instructions, configs for
Human3.6M, HumanEva-I and AMASS, and a sampler that works with other pre-trained motion diffusion models.

## Acknowledgements
## Acknowledgements
I am grateful for Prof. Stephen Gould for his supervision and guidance throughout this project,
despite his many commitments. I also thank the authors of
[HumanMAC](https://github.com/LinghaoChan/HumanMAC) (Ling-Hao Chen et al., 2023),
[DPM-Solver](https://github.com/LuChengTHU/dpm-solver) (Cheng Lu et al., 2022),
[LearnTrajDep](https://github.com/wei-mao-2019/LearnTrajDep) (Wei Mao et al., 2019) and
[BeLFusion](https://openaccess.thecvf.com/content/ICCV2023/html/Barquero_BeLFusion_Latent_Diffusion_for_Behavior-Driven_Human_Motion_Prediction_ICCV_2023_paper.html)
(German Barquero et al., 2023). The code builds on the first three; the repository lists what was
adapted from each.