---
title: Trigonometric Probability Flow ODE Solver
summary: A training-free multistep solver for pretrained EDM diffusion models operating on radian space. 
date: 2026-12-31
featured: true
tags: [Diffusion models, ODE solvers, EDM, Training-free sampling]
repo: https://github.com/Quancoder260503/TrigonometricProbabilityFlowODE
header: { file: /images/headers/trig-flow.webp, veil: 0.1, tall : true}
preview:
  file: /projects/trig-flow/process-afhq.mp4
  caption: AFHQv2 64×64, from pure noise to the final samples in 10 network evaluations.
documents:
  - title: Report
    file: /projects/trig-flow/trig-flow-report.pdf
---

Reader can find the full [report](#h-docs) can be read at the bottom of this page, and the code is on [GitHub](https://github.com/Quancoder260503/TrigonometricProbabilityFlowODE), please follow  README to download the checkpoints and reproduce every number below.

The solver works with the pretrained [EDM](https://github.com/NVlabs/edm) models (Karras et al., 2022) as they are, with no extra training. This work solves the probability flow ODE in the angle $\omega = \arctan(\sigma / \sigma_\mathrm{data})$, reuses previous network evaluations, and can apply a corrector at no extra cost, so $N$ noise levels need $N$ function evaluations (NFE).

## Story

While reading EDM (Karras et al., 2022), I came up with a question, can I design an ODE solver for the EDM parameterization, just as DPM-Solver (Lu et al., 2022a) does for the noise prediction one? I spent some time trying to construct it, and the result interestingly turned out to be another way of deriving the TrigFlow formulation of Lu and Song (2025).

Notably, on higher resolution images, the method reaches a competitive FID with far fewer function evaluations than the original Heun solver of EDM. Admittedly, by the time this work was finished (the end of 2026), generative modeling frameworks such as consistency models (Song et al., 2023) and inductive moment matching (Zhou et al., 2025) could already yield extremely good samples with only 1 or 2 function evaluations. So why bother with a solver? Those frameworks obtain their speed through training, either from scratch or by distilling an existing model, and consistency models in particular are known to be delicate to train (Lu and Song, 2025). A solver asks for none of this,  it takes an existing pretrained diffusion model and generates high quality samples from it, with no extra training required.

## Background, what EDM gives the solver

EDM makes two contributions that the solver relies on. The first is the sampling ODE. With the signal scale set to
one, a noisy sample is $\mathbf{x}(t) = \mathbf{x}_0 + \sigma(t)\,\boldsymbol{\epsilon}$ with
$\boldsymbol{\epsilon} \sim \mathcal{N}(\mathbf{0}, \mathbf{I})$, and the probability flow ODE is

$$
\frac{d\mathbf{x}}{dt} = -\dot\sigma(t)\,\sigma(t)\,\nabla_{\mathbf{x}} \log p_t(\mathbf{x}),
\qquad
p_t(\mathbf{x}) = \int \mathcal{N}\big(\mathbf{x} \mid \mathbf{x}_0, \sigma^2(t)\,\mathbf{I}\big)\, p_\mathrm{data}(\mathbf{x}_0)\, d\mathbf{x}_0 .
$$

Since $\sigma(t)$ is strictly increasing, the noise level, and later the angle, can be used in place of time.

The second is the parameterization of the denoiser, which uses the noise level $\sigma$ in place of the time step:

$$
D_\theta(\mathbf{x}, \sigma) = c_\mathrm{skip}(\sigma)\,\mathbf{x} + c_\mathrm{out}(\sigma)\, F_\theta\big(c_\mathrm{in}(\sigma)\,\mathbf{x},\, c_\mathrm{noise}(\sigma)\big),
$$

with coefficients chosen so that the network's input and target have unit variance and the amplification of its
error is as small as possible:

$$
c_\mathrm{skip}(\sigma) = \frac{\sigma_\mathrm{data}^2}{\sigma^2 + \sigma_\mathrm{data}^2}, \qquad
c_\mathrm{out}(\sigma) = \frac{\sigma\,\sigma_\mathrm{data}}{\sqrt{\sigma^2 + \sigma_\mathrm{data}^2}}, \qquad
c_\mathrm{in}(\sigma) = \frac{1}{\sqrt{\sigma^2 + \sigma_\mathrm{data}^2}} .
$$

The report derives both from scratch, starting from the SDE view of diffusion models.

## From the noise level to an angle

By Tweedie's formula, the denoiser gives the score,
$\nabla_{\mathbf{x}} \log p_t(\mathbf{x}) \approx \big(D_\theta(\mathbf{x}, \sigma) - \mathbf{x}\big) / \sigma^2$. Plugging this and the
coefficients into the ODE, its linear part can be solved exactly, and the remaining integral of the network is
naturally written in the variable

$$
\omega = \arctan\frac{\sigma}{\sigma_\mathrm{data}}, \qquad \sigma = \sigma_\mathrm{data}\tan\omega .
$$

With the rescaled state $\mathbf{z} = \mathbf{x} / \sqrt{\sigma^2 + \sigma_\mathrm{data}^2}$, the ODE becomes simply

$$
\frac{dZ}{d\omega} = -\hat F_\theta(\omega),
$$

which is exactly the probability flow ODE of TrigFlow (Lu and Song, 2025), up to the factor $\sigma_\mathrm{data}$ in
the state and the sign of the network. In this variable the EDM coefficients turn into trigonometric functions,

$$
c_\mathrm{skip} = \cos^2\omega, \qquad c_\mathrm{out} = \sigma_\mathrm{data}\sin\omega, \qquad c_\mathrm{in} = \frac{\cos\omega}{\sigma_\mathrm{data}},
$$

so the network's input is $Z = \cos\omega\,\mathbf{x}_0/\sigma_\mathrm{data} + \sin\omega\,\boldsymbol{\epsilon}$ and its target is
$\sin\omega\,\mathbf{x}_0/\sigma_\mathrm{data} - \cos\omega\,\boldsymbol{\epsilon}$: noise and data are mixed by a rotation.

Stepping this ODE directly in $\hat F_\theta$ is not optimal, though: the target rotates at a constant rate, so an Euler
step pays an error on every step even when the denoised sample does not change. I therefore approximate the denoiser
$D$ instead, which changes slowly at low noise. Going back to $\mathbf{x}$, the exact update from $\omega_s$ to $\omega_t$ is

$$
X(\omega_t) = \frac{\sigma_t}{\sigma_s}\, X(\omega_s) - \frac{\sigma_t}{\sigma_\mathrm{data}} \int_{\omega_s}^{\omega_t} \frac{D\big(X(\omega), \omega\big)}{\sin^2\omega}\, d\omega ,
$$

and every solver below is a way of approximating the integral.

## The solver

**First-order step.** Holding the denoiser fixed at the start of the step gives

$$
Z(\omega_t) = \cos\Delta_\omega\, Z(\omega_s) - \sin\Delta_\omega\, \hat F_\theta(\omega_s), \qquad \Delta_\omega = \omega_t - \omega_s ,
$$

which is the DDIM step (Song et al., 2021a) written as a rotation.

**Second order, at the centroid.** Any constant $\bar D$ in place of the denoiser gives the update
$\mathbf{x}_t = \frac{\sigma_t}{\sigma_s}\mathbf{x}_s + \big(1 - \frac{\sigma_t}{\sigma_s}\big)\bar D$. If $\bar D$ is the denoiser at an interior
angle, the first-order error term vanishes exactly when that angle is the centroid of the weight $\csc^2\omega$ over
the step:

$$
\omega_c = \frac{\omega_t\cot\omega_t - \omega_s\cot\omega_s + \ln\dfrac{\sin\omega_s}{\sin\omega_t}}{\cot\omega_t - \cot\omega_s} .
$$

A single-step solver built this way costs two evaluations per step, $2N - 1$ in total, the same as EDM's Heun solver.

**Reusing past evaluations.** The evaluations at previous noise levels are otherwise wasted. As in
DPM-Solver++(2M) (Lu et al., 2022b), the multistep solver keeps them in a buffer and interpolates the denoiser
linearly in $\omega$ through the last two, reading the value at the centroid without a new network call:

$$
\tilde D(\omega_c) = D_{i-1} + \frac{\omega_c - \omega_{i-1}}{\omega_{i-1} - \omega_{i-2}}\big(D_{i-1} - D_{i-2}\big).
$$

Each noise level then needs a single evaluation, $N$ in total. A third-order version uses the last three evaluations
and a quadratic in $\omega$.

**Predictor-corrector.** As in UniPC (Zhao et al., 2023), the step is then redone with the new evaluation. The
predictor extrapolates from the past to get $\tilde{\mathbf{x}}_t$; the denoiser is evaluated there,
$D_t = D_\theta(\tilde{\mathbf{x}}_t, \sigma_t)$, and interpolating through $D_t$ and $D_{t-1}$ gives the corrected sample. Since
$\omega_c$ lies between the two, the corrector interpolates instead of extrapolating, which is why it is expected to be
more accurate. $D_t$ is kept in the buffer for the next step, so the corrector costs nothing extra.

### The algorithm

This is the solver used for all results on this page, with $p = 2$ points (the report also gives the $p = 3$
version). The total cost is $N$ network evaluations.

**Inputs.** A pretrained denoiser $D_\theta(\mathbf{x}, \sigma)$, the data standard deviation $\sigma_\mathrm{data}$, and a
decreasing grid of noise levels $\sigma_0 > \sigma_1 > \dots > \sigma_{N-1} = \sigma_\mathrm{min} > \sigma_N = 0$.

1. **Set up.** Compute the angles $\omega_i = \arctan(\sigma_i / \sigma_\mathrm{data})$, sample
   $\mathbf{x} \sim \mathcal{N}(\mathbf{0}, \sigma_0^2\,\mathbf{I})$, evaluate $D_0 = D_\theta(\mathbf{x}, \sigma_0)$ and put it in the buffer.
2. **For each noise level** $i = 1, \dots, N - 1$, with $\omega_c$ the centroid of the step from $\omega_{i-1}$ to $\omega_i$:
   - **Predictor.** Take $\bar D = D_0$ if $i = 1$, and otherwise the interpolated value $\tilde D(\omega_c)$ from the
     last two evaluations in the buffer. Step to
     $\tilde{\mathbf{x}} = \frac{\sigma_i}{\sigma_{i-1}}\,\mathbf{x} + \big(1 - \frac{\sigma_i}{\sigma_{i-1}}\big)\bar D$.
   - **Corrector** (skipped at the last level, where it would need one more evaluation). Evaluate
     $D_i = D_\theta(\tilde{\mathbf{x}}, \sigma_i)$ and put it in the buffer. Interpolate through the new point,
     $$
     \bar D^{c} = D_{i-1} + \frac{\omega_c - \omega_{i-1}}{\omega_i - \omega_{i-1}}\big(D_i - D_{i-1}\big),
     $$
     and redo the step from the same start,
     $\mathbf{x} = \frac{\sigma_i}{\sigma_{i-1}}\,\mathbf{x} + \big(1 - \frac{\sigma_i}{\sigma_{i-1}}\big)\bar D^{c}$.
3. **Finish.** Return $D_\theta(\tilde{\mathbf{x}}, \sigma_{N-1})$, the first-order step to $\sigma_N = 0$.

The report proves the convergence order of the single-step and multistep solvers.

### Where the noise levels go

In $\omega$, the natural choice is an evenly spaced grid. But $\sigma = \sigma_\mathrm{data}\tan\omega$ grows very fast near
$\omega = \pi/2$, so even steps in $\omega$ are very large steps in $\sigma$ at high noise: with $\sigma_\mathrm{data} = 0.5$ and
$N = 10$, the first step goes from $\sigma = 80$ directly to $\sigma \approx 2.75$, while the grid of Karras et al. (2022) only
goes to $\sigma \approx 42.4$. The mixed grid interpolates between the two, biased towards EDM's:

$$
\sigma_i = \sigma_\mathrm{data}\tan\big((1 - m)\,\omega_i^\mathrm{EDM} + m\,\omega_i^\mathrm{even}\big), \qquad m = 0.25,
$$

where $\omega_i^\mathrm{EDM}$ is the angle of the $i$-th noise level of EDM's $\rho = 7$ grid and $\omega_i^\mathrm{even}$ is evenly
spaced between the same endpoints. $m = 0$ recovers EDM's grid and $m = 1$ the evenly spaced one.

## Results

All runs use NVIDIA's pretrained EDM weights, with $\sigma_\mathrm{min} = 0.002$ and $\sigma_\mathrm{max} = 80$ as in Karras et
al. (2022). FID on 50,000 images, lower is better. "This work" is the 2nd order multistep solver with the corrector,
on the mixed grid (`mix_rate` 0.25, ρ = 7).

| Dataset | Solver | 10 NFE | 20 NFE | 30 NFE | 50 NFE |
| :-- | :-- | --: | --: | --: | --: |
| CIFAR-10 32×32 | Heun* | 14.39 | 2.20 | **1.83** | |
| | This work | **6.57** | **2.14** | 1.95 | |
| FFHQ 64×64 | Heun* | 180.12 | 4.37 | 2.88 | |
| | This work | **7.73** | **2.84** | **2.56** | |
| ImageNet 64×64 | Heun* | | 3.23 | 2.57 | 2.36 |
| | This work | | **2.54** | **2.35** | **2.28** |

\* Heun always uses an odd number of evaluations, so it runs at 11, 21, 31 and 51 NFE.

By reusing the previous evaluations, the multistep solver on the mixed grid achieves a much better FID than the
Heun solver at a low number of NFE. A likely reason is the finer step size: with 10 NFE, the multistep solver has 9
gaps between its noise levels, while Heun has only 5 with 11 NFE. The advantage shrinks as the NFE grows, and on
CIFAR-10 Heun is slightly better at 31 NFE.

The grid matters as much as the solver. In the report, the mixed grid beats the evenly spaced one in every setting
except the third-order solver at 10 NFE, whose samples break down: there the steps are large and uneven, so its
estimates of the first and second derivatives from three past points become strongly biased. With more steps, the
second- and third-order solvers on the mixed grid give almost the same FID, so the order of the solver matters
much less. All of these solvers approximate the same ODE and should converge as the NFE grows; the choice of solver
and grid mainly decides how fast they get there, which is exactly what matters when evaluations are limited.

### Samples

Sampling at 10 NFE, from noise to the final images.

<figure class="clip"><video data-autoplay muted loop playsinline preload="none" poster="/projects/trig-flow/process-ffhq.webp" src="/projects/trig-flow/process-ffhq.mp4" aria-label="FFHQ 64×64: sampling from noise to images in 10 steps"></video><figcaption>FFHQ 64×64</figcaption></figure>

<figure class="clip"><video data-autoplay muted loop playsinline preload="none" poster="/projects/trig-flow/samples-imagenet.webp" src="/projects/trig-flow/process-imagenet.mp4" aria-label="ImageNet 64×64: sampling from noise to images in 10 steps"></video><figcaption>ImageNet 64×64</figcaption></figure>

<figure class="clip"><video data-autoplay muted loop playsinline preload="none" poster="/projects/trig-flow/process-cifar.webp" src="/projects/trig-flow/process-cifar.mp4" aria-label="CIFAR-10 32×32: sampling from noise to images in 10 steps"></video><figcaption>CIFAR-10 32×32</figcaption></figure>

<details class="more">
<summary>Step-by-step trajectories</summary>

Each row follows one sample from noise on the left to the final image on the right.

<figure class="clip"><a href="/projects/trig-flow/strip-afhq.webp"><img src="/projects/trig-flow/strip-afhq.webp" alt="AFHQv2 64×64: each row follows one sample from noise to the final image" /></a><figcaption>AFHQv2 64×64</figcaption></figure>

<figure class="clip"><a href="/projects/trig-flow/strip-ffhq.webp"><img src="/projects/trig-flow/strip-ffhq.webp" alt="FFHQ 64×64: each row follows one sample from noise to the final image" /></a><figcaption>FFHQ 64×64</figcaption></figure>

<figure class="clip"><a href="/projects/trig-flow/strip-imagenet.webp"><img src="/projects/trig-flow/strip-imagenet.webp" alt="ImageNet 64×64: each row follows one sample from noise to the final image" /></a><figcaption>ImageNet 64×64</figcaption></figure>

<figure class="clip"><a href="/projects/trig-flow/strip-cifar.webp"><img src="/projects/trig-flow/strip-cifar.webp" alt="CIFAR-10 32×32: each row follows one sample from noise to the final image" /></a><figcaption>CIFAR-10 32×32</figcaption></figure>

</details>

## Limitations and future ideas

The result depends heavily on where the noise levels are placed, and the mixed grid is only a simple heuristic with
a hand-picked weight. A natural next step is to optimize the step sizes directly. One approach is dynamic
programming. If you are a competitive programmer, this should read like a familiar problem: from a set of candidate
angles $\Omega$, choose $N$ of them, with the two endpoints fixed, that minimize the total cost

$$
\min_{\omega_0 > \omega_1 > \dots > \omega_{N-1},\ \omega_i \in \Omega}\ \sum_{i=1}^{N-1} f(\omega_{i-1}, \omega_i),
$$

where $f$ measures the error of stepping from $\omega_{i-1}$ to $\omega_i$, for example an approximation of the KL
divergence, the Wasserstein-1 distance or the maximum mean discrepancy. This is a shortest path problem with a fixed
number of edges. One difficulty is that the error of a multistep solver also depends on the earlier steps, so the
state of the dynamic program has to remember more than one angle. Related ideas have been explored by Watson et al.
(2021) and Sabour et al. (2024); adapting them to the multistep solver in radian space is left to my future self, or
to any reader who found this work interesting.

## Code and license

The code is on [GitHub](https://github.com/Quancoder260503/TrigonometricProbabilityFlowODE), with instructions to
download NVIDIA's checkpoints and FID statistics, generate samples and compute the FID. Parts of it are adapted from
NVIDIA's EDM code, so it is released under
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), for non-commercial use only. This project is not
affiliated with or endorsed by NVIDIA or OpenAI.

## References

- Karras, T. et al. (2022). [Elucidating the Design Space of Diffusion-Based Generative Models](https://proceedings.neurips.cc/paper_files/paper/2022/hash/a98846e9d9cc01cfb87eb694d946ce6b-Abstract.html). NeurIPS.
- Lu, C. and Song, Y. (2025). [Simplifying, Stabilizing and Scaling Continuous-Time Consistency Models](https://openreview.net/forum?id=LyJi5ugyJx). ICLR.
- Lu, C. et al. (2022a). [DPM-Solver: A Fast ODE Solver for Diffusion Probabilistic Model Sampling in Around 10 Steps](https://papers.neurips.cc/paper_files/paper/2022/hash/260a14acce2a89dad36adc8eefe7c59e-Abstract-Conference.html). NeurIPS.
- Lu, C. et al. (2022b). [DPM-Solver++: Fast Solver for Guided Sampling of Diffusion Probabilistic Models](https://arxiv.org/abs/2211.01095). arXiv.
- Song, J., Meng, C. and Ermon, S. (2021a). [Denoising Diffusion Implicit Models](https://openreview.net/forum?id=St1giarCHLP). ICLR.
- Song, Y. et al. (2021b). [Score-Based Generative Modeling through Stochastic Differential Equations](https://openreview.net/forum?id=PxTIG12RRHS). ICLR.
- Song, Y. et al. (2023). [Consistency Models](https://proceedings.mlr.press/v202/song23a.html). ICML.
- Zhou, L., Ermon, S. and Song, J. (2025). [Inductive Moment Matching](https://proceedings.mlr.press/v267/zhou25c.html). ICML.
- Zhao, W. et al. (2023). [UniPC: A Unified Predictor-Corrector Framework for Fast Sampling of Diffusion Models](https://papers.neurips.cc/paper_files/paper/2023/hash/9c2aa1e456ea543997f6927295196381-Abstract-Conference.html). NeurIPS.
- Watson, D. et al. (2021). [Learning to Efficiently Sample from Diffusion Probabilistic Models](https://arxiv.org/abs/2106.03802). arXiv.
- Sabour, A., Fidler, S. and Kreis, K. (2024). [Align Your Steps: Optimizing Sampling Schedules in Diffusion Models](https://proceedings.mlr.press/v235/sabour24a.html). ICML.
