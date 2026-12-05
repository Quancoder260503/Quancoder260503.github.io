---
title: "Diffusion GRPO: Critic-Free Reinforcement Learning Fine-Tuning of Text-to-Image Diffusion Models"
summary: Reinforcement learning fine-tuning of Stable Diffusion v1.5 without a critic. On single prompts it reached ImageReward scores of about 1.7 to 1.8 within roughly 1,500 gradient steps, a fraction of the 10K steps DPOK reports for its single-prompt results.
date: 2026-11-27
tags: [Diffusion models, Reinforcement learning, GRPO, Stable Diffusion v1.5, LoRA]
featured: true
repo: https://github.com/Quancoder260503/Fine-Tuning-Diffusion-Model-via-Online-Reinforcement-Learning-
demo: https://minhquan26052003-diffusiongrpo.hf.space
demoNote: Pick one of three prompts and generate. The same seeds go through the original Stable Diffusion v1.5 and the model fine-tuned with GRPO for that prompt, so the two sets of images can be compared directly. You can also type your own prompt.
demoPoster: /projects/diffusion-grpo/demo-poster.webp
header: { file: /images/headers/green-rabbits.webp, veil: 0.1 }
preview:
  file: /projects/diffusion-grpo/samples-green-rabbit.webp
  caption: '"A green colored rabbit." Each row is a saved checkpoint (iterations 0, 100 and 200), and each column uses the same random seed.'
documents:
  - title: Technical report
    file: /projects/diffusion-grpo/diffusion-grpo-report.pdf
---

The base model is [Stable Diffusion v1.5](https://huggingface.co/stable-diffusion-v1-5/stable-diffusion-v1-5), released under the [CreativeML OpenRAIL-M licence](https://huggingface.co/spaces/CompVis/stable-diffusion-license).
The full [technical report](#h-docs) can be read at the bottom of this page, and the code is on
[GitHub](https://github.com/Quancoder260503/Fine-Tuning-Diffusion-Model-via-Online-Reinforcement-Learning-).

This page sets out the method and the results. It starts with the reinforcement learning needed, from Markov
decision processes up to GRPO, then reviews diffusion models, and puts the two together: the denoising chain as
a decision process, the regulariser that keeps the fine-tuned model close to the pre-trained one, and the training
algorithm. The [experimental setup](#experimental-setup) and [results](#results) follow; skip ahead if you are here
for the pictures.

## Motivation

The project started from a suggestion my supervisor made while I was working on diffusion models for
[human pose forecasting](/projects/thesis/). Applying reinforcement learning there made the results worse: a
reliable reward for predicted motion is very hard to construct, and there is no human feedback to fall back
on (and even if there were, judging predicted motion is difficult for people too). The idea nonetheless
opened a new research direction, and I spent the northern-hemisphere summer learning how to fine-tune
diffusion models with reinforcement learning.

Along the way I studied DPOK (Fan et al., 2023), an effective method for fine-tuning text-to-image diffusion
models. DPOK trains a value function alongside the policy, so two models, an actor and a critic, are trained
together. This project uses the idea of Group Relative Policy Optimization (GRPO; Shao et al., 2024) instead,
which removes the critic: only the policy is trained. I did not have the compute to train on a full prompt
set, so each run fine-tunes on a single prompt; on those, GRPO reached high ImageReward scores in far fewer
gradient steps than the budget DPOK reports.

## Background: reinforcement learning

### Markov decision processes

A Markov decision process (MDP) is a tuple $\langle \mathcal{S}, \mathcal{A}, \mathcal{T}, \mathcal{R}, \gamma \rangle$, where:

- $\mathcal{S}$ is the state space and $\mathcal{A}$ the action space.
- $\mathcal{T}$ is the transition kernel: for $s \in \mathcal{S}$ and $a \in \mathcal{A}$, $\mathcal{T}(\cdot \mid s, a)$ is a
  probability distribution over $\mathcal{S}$ (a probability mass function when $\mathcal{S}$ is discrete, a density
  when it is continuous, as it is for diffusion latents). If $s'$ is the state observed after taking action $a$
  in state $s$, then $s' \sim \mathcal{T}(\cdot \mid s, a)$.
- $\mathcal{R}$ is the reward function. It can depend on the state and the action,
  $\mathcal{R} : \mathcal{S} \times \mathcal{A} \to \mathbb{R}$, or on the state alone, $\mathcal{R} : \mathcal{S} \to \mathbb{R}$.
  This section uses the state-only form $R(s)$.
- $\gamma \in [0, 1)$ is the discount rate. It makes the infinite-horizon return converge: for bounded rewards,
  $\big|\sum_t \gamma^t R(s_t)\big| \le \max_s |R(s)| / (1 - \gamma) < \infty$. For a finite horizon, such as the
  diffusion MDP below, $\gamma = 1$ is allowed.

A trajectory is $\tau = (s_0, a_0, s_1, a_1, \dots)$, and $\tau \sim \pi$ means $s_0 \sim p(s_0)$,
$a_t \sim \pi(\cdot \mid s_t)$ and $s_{t+1} \sim \mathcal{T}(\cdot \mid s_t, a_t)$. The initial distribution $p(s_0)$
is the same for every policy. For the current policy $\pi_{\theta_\mathrm{old}}$ we write $\pi_\mathrm{old}$, and
$V_\mathrm{old}$, $Q_\mathrm{old}$, $A_\mathrm{old}$ for its value, state–action value and advantage functions.

### Value functions

The value of a state and the value of a state–action pair under a policy $\pi$ are

$$
\begin{aligned}
V_\pi(s_t) &= \mathbb{E}_{\tau \sim \pi}\Big[\sum_{i=t}^{\infty} \gamma^{i-t} R(s_i) \,\Big|\, s_t\Big], \\
Q_\pi(s_t, a_t) &= \mathbb{E}_{\tau \sim \pi}\Big[\sum_{i=t}^{\infty} \gamma^{i-t} R(s_i) \,\Big|\, s_t, a_t\Big],
\end{aligned}
$$

and the advantage is $A_\pi(s, a) = Q_\pi(s, a) - V_\pi(s)$: how much better action $a$ does in state $s$ than the
policy does on average there. When the transition model or the reward is unknown and can only be sampled,
the MDP is solved by reinforcement learning. The quantity to maximise is the expected discounted return

$$
\eta(\pi) = \mathbb{E}_{\tau \sim \pi}\Big[\sum_{t=0}^{\infty} \gamma^t R(s_t)\Big].
$$

### Relating a new policy to the current one

Trust Region Policy Optimization (TRPO; Schulman et al., 2015), building on Kakade and Langford (2002), relates
the return of any policy $\pi$ to that of the current policy:

$$
\eta(\pi) = \eta(\pi_\mathrm{old}) + \mathbb{E}_{\tau \sim \pi}\Big[\sum_{t=0}^{\infty} \gamma^t A_\mathrm{old}(s_t, a_t)\Big].
$$

**Proof.** Write $s'_{t+1} \sim \mathcal{T}(\cdot \mid s_t, a_t)$, $\mathbb{E}_\pi$ for $\mathbb{E}_{\tau \sim \pi}$, and
$\mathbb{E}'$ for the expectation over $s'_{t+1}$. Then

$$
\begin{aligned}
&\mathbb{E}_{\pi}\Big[\sum_{t=0}^{\infty} \gamma^t A_\mathrm{old}(s_t, a_t)\Big] \\
&\quad= \mathbb{E}_{\pi}\Big[\sum_{t=0}^{\infty} \gamma^t \big\{Q_\mathrm{old}(s_t, a_t) - V_\mathrm{old}(s_t)\big\}\Big] && \text{(a)}\\
&\quad= \mathbb{E}_{\pi}\Big[\sum_{t=0}^{\infty} \gamma^t \big\{R(s_t) + \gamma\, \mathbb{E}'\big[V_\mathrm{old}(s'_{t+1})\big] - V_\mathrm{old}(s_t)\big\}\Big] && \text{(b)}\\
&\quad= \mathbb{E}_{\pi}\Big[\sum_{t=0}^{\infty} \gamma^t R(s_t)\Big] + \sum_{t=0}^{\infty} \gamma^{t+1}\, \mathbb{E}_{\pi}\Big[\mathbb{E}'\big[V_\mathrm{old}(s'_{t+1})\big]\Big] \\
&\qquad\quad - \sum_{t=0}^{\infty} \gamma^t\, \mathbb{E}_{\pi}\big[V_\mathrm{old}(s_t)\big] && \text{(c)}\\
&\quad= \eta(\pi) + \sum_{t=0}^{\infty} \gamma^{t+1}\, \mathbb{E}_{\pi}\big[V_\mathrm{old}(s_{t+1})\big] - \sum_{t=0}^{\infty} \gamma^t\, \mathbb{E}_{\pi}\big[V_\mathrm{old}(s_t)\big] && \text{(d)}\\
&\quad= \eta(\pi) - \mathbb{E}_{s_0 \sim p(s_0)}\big[V_\mathrm{old}(s_0)\big] && \text{(e)}\\
&\quad= \eta(\pi) - \eta(\pi_\mathrm{old}). && \text{(f)}
\end{aligned}
$$

Step by step:

- (a) uses $A = Q - V$.
- (b) expands $Q_\mathrm{old}$ by one step, $Q_\mathrm{old}(s, a) = R(s) + \gamma\, \mathbb{E}_{s'}[V_\mathrm{old}(s')]$, where $s' \sim \mathcal{T}(\cdot \mid s, a)$.
- (c) splits the sum by linearity of expectation, which is allowed because the sums converge absolutely when
  $\gamma < 1$ and the rewards are bounded.
- (d) is the tower property: under $\pi$, $s'_{t+1}$ has the same law as $s_{t+1}$.
- (e) telescopes the two sums, leaving only the $t = 0$ term.
- (f) uses that $p(s_0)$ does not depend on the policy, so $\mathbb{E}_{s_0}[V_\mathrm{old}(s_0)] = \eta(\pi_\mathrm{old})$. $\square$

### A local surrogate objective

Given $\pi_\mathrm{old}$, the task is to find parameters $\theta$ that maximise $\eta(\pi_\theta)$. Since
$\eta(\pi_\mathrm{old})$ is a constant,

$$
\begin{aligned}
\operatorname*{arg\,max}_\theta \eta(\pi_\theta)
&= \operatorname*{arg\,max}_\theta \mathbb{E}_{\tau \sim \pi_\theta}\Big[\sum_{t=0}^{\infty} \gamma^t A_\mathrm{old}(s_t, a_t)\Big] \\
&= \operatorname*{arg\,max}_\theta \sum_{t=0}^{\infty} \gamma^t \int \pi_\theta(s_t, a_t)\, A_\mathrm{old}(s_t, a_t) \,\mathrm{d}s_t \,\mathrm{d}a_t \\
&= \operatorname*{arg\,max}_\theta \int P_\theta(s) \Big\{\int \pi_\theta(a \mid s)\, A_\mathrm{old}(s, a) \,\mathrm{d}a\Big\} \mathrm{d}s \\
&= \operatorname*{arg\,max}_\theta \mathbb{E}_{s \sim d_\theta}\, \mathbb{E}_{a \sim \pi_\theta(\cdot \mid s)}\big[A_\mathrm{old}(s, a)\big],
\end{aligned}
$$

where $\pi_\theta(s_t, a_t)$ is the joint law of $(s_t, a_t)$ at step $t$ under $\pi_\theta$,
$P_\theta(s) = \sum_{t=0}^{\infty} \gamma^t P(s_t = s \mid \pi_\theta)$ is the discounted state visitation, and
$d_\theta = (1 - \gamma) P_\theta$ is its normalised version. It integrates to 1, so it is a proper distribution,
and the factor $1 - \gamma$ does not change the maximiser.

This objective is hard to optimise because the state distribution $d_\theta$ itself depends on $\theta$. The
standard remedy is to use the current policy's state distribution instead, replacing $d_\theta$ by
$d_{\theta_\mathrm{old}}$, which gives the surrogate

$$
\mathbb{E}_{s \sim d_{\theta_\mathrm{old}}}\, \mathbb{E}_{a \sim \pi_\theta(\cdot \mid s)}\big[A_\mathrm{old}(s, a)\big].
$$

It agrees with the true objective to first order around $\theta_\mathrm{old}$. The inner expectation is over the new
policy's actions; importance sampling rewrites it in terms of actions from the current policy, which are the ones
we can sample:

$$
\begin{aligned}
\mathbb{E}_{a \sim \pi_\theta(\cdot \mid s)}\big[A_\mathrm{old}(s, a)\big]
&= \int \frac{\pi_\theta(a \mid s)}{\pi_\mathrm{old}(a \mid s)}\, A_\mathrm{old}(s, a)\, \pi_\mathrm{old}(a \mid s) \,\mathrm{d}a \\
&= \mathbb{E}_{a \sim \pi_\mathrm{old}(\cdot \mid s)}\big[\rho_\theta(s, a)\, A_\mathrm{old}(s, a)\big],
\end{aligned}
$$

with the probability ratio $\rho_\theta(s, a) = \pi_\theta(a \mid s) / \pi_\mathrm{old}(a \mid s)$. The gradient can then be
estimated by Monte Carlo from rollouts $\tau \sim \pi_\mathrm{old}$.

### Trust regions: TRPO and PPO

The surrogate is only a local approximation, so $\pi_\theta$ must stay close to $\pi_\mathrm{old}$. Keeping the update
small also guards against the failure mode of a single overly aggressive step. TRPO poses this as a constrained
problem, measuring the change by the KL divergence with the old policy as the reference (first argument),
averaged over the states the old policy visits:

$$
\begin{aligned}
\max_\theta \quad & \mathbb{E}_{s \sim d_{\theta_\mathrm{old}},\, a \sim \pi_\mathrm{old}(\cdot \mid s)}\big[\rho_\theta(s, a)\, A_\mathrm{old}(s, a)\big] \\
\text{subject to} \quad & \mathbb{E}_{s \sim d_{\theta_\mathrm{old}}}\Big[D_\mathrm{KL}\big(\pi_\mathrm{old}(\cdot \mid s) \,\|\, \pi_\theta(\cdot \mid s)\big)\Big] \le \delta,
\end{aligned}
$$

where $\delta$ is the trust-region size, a hyperparameter such as $0.01$. (The KL divergence is not a distance: it is
not symmetric, which is why the order of the arguments matters.) TRPO solves this with a linear approximation of
the objective and a quadratic approximation of the constraint through the Fisher information matrix, using the
conjugate gradient method followed by a line search.

Proximal Policy Optimization (PPO; Schulman et al., 2017) reaches similar performance with plain first-order
gradient steps, replacing the constraint with clipping:

$$
L_\mathrm{PPO}(\theta) = \mathbb{E}_{s \sim d_{\theta_\mathrm{old}},\, a \sim \pi_\mathrm{old}(\cdot \mid s)}\Big[\min\big\{\rho_\theta\, A_\mathrm{old},\ \operatorname{clip}(\rho_\theta, 1 - \epsilon, 1 + \epsilon)\, A_\mathrm{old}\big\}\Big],
$$

with $\rho_\theta$ and $A_\mathrm{old}$ evaluated at $(s, a)$. When the advantage is positive (the action does better than
average), the update raises the likelihood of $a$ in state $s$, but once the ratio exceeds $1 + \epsilon$ the
objective stops increasing, so there is no incentive to push further. When the advantage is negative, the update
lowers the likelihood, and once the ratio falls below $1 - \epsilon$ there is no further incentive to lower it. The
clip range $\epsilon$ is a hyperparameter, typically $0.1$ to $0.2$. The policy thus improves without moving far
from the current one.

### GRPO: a baseline from a group of samples

In practice, TRPO and PPO are both used as actor–critic methods: they train a policy (the actor) together with a
value function (the critic) used to estimate the advantage. Group Relative Policy Optimization, introduced in
DeepSeekMath for fine-tuning a large language model on mathematical reasoning, removes the critic by replacing the
learned value baseline with one computed from a group of samples for the same prompt.

For one condition (prompt) $c$, sample $G$ trajectories $\tau_1, \dots, \tau_G \sim \pi_\mathrm{old}$ of the same length
$T$, $\tau_i = (s_{i,0}, a_{i,0}, s_{i,1}, a_{i,1}, \dots, s_{i,T})$, and let $\mathbf{r} = (r_1, \dots, r_G)$ be their final
rewards. Every step $j$ of trajectory $i$ gets the same group-standardised advantage

$$
\hat{A}_i = \frac{r_i - \operatorname{mean}(\mathbf{r})}{\operatorname{std}(\mathbf{r}) + \varepsilon_\mathrm{std}},
\qquad
A_\mathrm{old}(s_{i,j}, a_{i,j}) \approx \hat{A}_i,
$$

where the small constant $\varepsilon_\mathrm{std} > 0$ avoids dividing by zero when all $G$ rewards are equal. The
statistics are computed within each group (one prompt), not across the whole batch of prompts, and $\hat{A}_i$ then
replaces $A_\mathrm{old}$ in the PPO objective.

## Background: diffusion models

### Forward and reverse processes

A diffusion model defines a stochastic process that gradually turns a sample from the data distribution into
standard Gaussian noise, and learns to reverse it, carrying Gaussian samples back to the data distribution. (It can
be viewed as a Markovian hierarchical VAE with a fixed encoder.) The forward process is specified by its
conditionals

$$
q(\mathbf{x}_t \mid \mathbf{x}_0) = \mathcal{N}\big(\mathbf{x}_t;\ \alpha(t)\, \mathbf{x}_0,\ \sigma(t)^2 \mathbf{I}_d\big),
$$

where $d$ is the dimension of the data and $\alpha(t)$, $\sigma(t)$ define the noise schedule. To generate, start from
$\mathbf{x}_T \sim \mathcal{N}(\mathbf{0}, \mathbf{I}_d)$ and repeatedly sample from the learned reverse step

$$
p_\theta(\mathbf{x}_{t-1} \mid \mathbf{x}_t) = \mathcal{N}\big(\mathbf{x}_{t-1};\ \mu_\theta(\mathbf{x}_t, t),\ \Sigma_\theta(\mathbf{x}_t, t)\big),
$$

where $\mu_\theta$ and $\Sigma_\theta$ are learned (in practice $\Sigma_\theta$ is often fixed by the schedule). The model is
trained by minimising, up to the weighting of the time steps and the terms at $t = 1$ and $t = T$, the negative
evidence lower bound

$$
\mathbb{E}_{\mathbf{x}_0 \sim p_\mathrm{data},\ t \sim \mathcal{U}\{1, \dots, T\},\ \mathbf{x}_t \sim q(\cdot \mid \mathbf{x}_0)}\Big[D_\mathrm{KL}\big(q(\mathbf{x}_{t-1} \mid \mathbf{x}_t, \mathbf{x}_0) \,\|\, p_\theta(\mathbf{x}_{t-1} \mid \mathbf{x}_t)\big)\Big].
$$

Up to a time-dependent weighting, this is equivalent to learning to predict the noise, the clean data or the score
function.

### Classifier-free guidance

Text-to-image models use classifier-free guidance (Ho and Salimans, 2022). Let
$\hat{\mathbf{x}}_\theta(\mathbf{x}_t, t, c)$ be the model's estimate of the clean sample given the noisy sample $\mathbf{x}_t$ at step
$t$ and a conditioning signal $c$, and $\hat{\mathbf{x}}_\theta(\mathbf{x}_t, t, \varnothing)$ the unconditional estimate. Viewing
both as vectors, guidance pushes the unconditional estimate towards the conditional one by a scale $w$:

$$
\hat{\mathbf{x}}^{\,w}_\theta(\mathbf{x}_t, t, c) = \hat{\mathbf{x}}_\theta(\mathbf{x}_t, t, \varnothing) + w\big(\hat{\mathbf{x}}_\theta(\mathbf{x}_t, t, c) - \hat{\mathbf{x}}_\theta(\mathbf{x}_t, t, \varnothing)\big).
$$

The scale must be chosen with care: too large a value reduces diversity, saturates the images and pushes samples
out of distribution. (It is written $w$ rather than $\gamma$, which is already the discount rate.) Stable Diffusion
predicts the noise $\boldsymbol{\epsilon}_\theta$ rather than $\hat{\mathbf{x}}_\theta$ and applies the same linear combination to it;
for a fixed $\mathbf{x}_t$ the two forms give the same guided update, because $\hat{\mathbf{x}}_\theta$ is an affine function of
$\boldsymbol{\epsilon}_\theta$.

## Denoising as a decision process

### The MDP

The reverse diffusion chain is a finite-horizon MDP with $\gamma = 1$:

- **State:** $s_t = (\mathbf{x}_{T-t}, c)$, the current noisy sample together with the conditioning signal $c$.
- **Action:** $a_t = \mathbf{x}_{T-t-1}$, the next, less noisy sample.
- **Transition:** deterministic, $p(s_{t+1} \mid s_t, a_t) = \delta_{a_t}(\mathbf{x}_{T-t-1})\, \delta_c(c')$, so the next state is
  $(a_t, c)$; here $\delta$ is the Dirac delta. The initial state follows $p(s_0) = \mathcal{N}(\mathbf{x}_T; \mathbf{0}, \mathbf{I})\, p(c)$.
- **Reward:** $R(s_t, a_t) = r(\mathbf{x}_0, c)$ if $t = T - 1$, and $0$ otherwise. This MDP uses the state–action form of
  the reward, and only the final image is scored.
- **Policy:** the reverse step of the diffusion model, $\pi_\theta(a_t \mid s_t) = p_\theta(\mathbf{x}_{T-t-1} \mid \mathbf{x}_{T-t}, c)$.

A trajectory is the whole denoising chain, written $\tau = \mathbf{x}_{0:T}$, so $p_\theta(\tau \mid c) = p_\theta(\mathbf{x}_{0:T} \mid c)$.

### The policy gradient

The objective is the expected reward of the final images,

$$
J(\theta) = \mathbb{E}_{c \sim p(c),\ \mathbf{x}_0 \sim p_\theta(\cdot \mid c)}\big[r(\mathbf{x}_0, c)\big],
$$

and maximising $J$ is the same as minimising $-J$. The reward does not depend on $\theta$; assuming enough regularity
to exchange $\nabla_\theta$ and the integral, its gradient decomposes over the denoising steps:

$$
\begin{aligned}
\nabla_\theta J(\theta)
&= \nabla_\theta \int p(c)\, p_\theta(\mathbf{x}_0 \mid c)\, r(\mathbf{x}_0, c) \,\mathrm{d}\mathbf{x}_0 \,\mathrm{d}c && \text{(a)}\\
&= \nabla_\theta \int p(c)\, p_\theta(\tau \mid c)\, r(\mathbf{x}_0, c) \,\mathrm{d}\tau \,\mathrm{d}c && \text{(b)}\\
&= \int p(c)\, r(\mathbf{x}_0, c)\, p_\theta(\tau \mid c)\, \nabla_\theta \log p_\theta(\tau \mid c) \,\mathrm{d}\tau \,\mathrm{d}c && \text{(c)}\\
&= \int p(c)\, r(\mathbf{x}_0, c)\, p_\theta(\tau \mid c) \sum_{t=1}^{T} \nabla_\theta \log p_\theta(\mathbf{x}_{t-1} \mid \mathbf{x}_t, c) \,\mathrm{d}\tau \,\mathrm{d}c && \text{(d)}\\
&= \mathbb{E}_{c \sim p(c),\ \tau \sim p_\theta(\cdot \mid c)}\Big[r(\mathbf{x}_0, c) \sum_{t=1}^{T} \nabla_\theta \log p_\theta(\mathbf{x}_{t-1} \mid \mathbf{x}_t, c)\Big]. && \text{(e)}
\end{aligned}
$$

Here (b) writes the marginal of $\mathbf{x}_0$ as an integral over the rest of the trajectory; (c) uses the log-derivative
trick $\nabla_\theta p_\theta = p_\theta\, \nabla_\theta \log p_\theta$; and (d) uses the factorisation
$p_\theta(\tau \mid c) = p(\mathbf{x}_T) \prod_{t=1}^{T} p_\theta(\mathbf{x}_{t-1} \mid \mathbf{x}_t, c)$, whose prior $p(\mathbf{x}_T)$ does not
depend on $\theta$. GRPO replaces $r(\mathbf{x}_0, c)$ by the group-standardised advantage $\hat{A}$, and the plain log-likelihood
by PPO's clipped importance ratio, applied at every denoising step.

## Staying close to the pre-trained model

Optimising the reward on a small set of prompts can make the model overfit to them and lose features it learned in
pre-training, which degrades the original model's generation abilities. Like DPOK, the objective therefore also
minimises the KL divergence $D_\mathrm{KL}\big(p_\theta(\mathbf{x}_0 \mid c) \,\|\, p_\mathrm{pre}(\mathbf{x}_0 \mid c)\big)$ between the
fine-tuned model and the pre-trained model $p_\mathrm{pre} = p_{\theta_\mathrm{pre}}$. This divergence is intractable, because the
marginal $p_\theta(\mathbf{x}_0 \mid c)$ requires integrating over all trajectories, but it has a tractable upper bound,
pointed out in DPOK and derived below.

### The log-sum inequality

**Lemma.** Let $p$ and $q$ be non-negative functions on a space $\mathcal{X}$ (here $\mathcal{X} = \mathbb{R}^{dT}$), with
$0 < Z_p = \int p(x) \,\mathrm{d}x < \infty$ and $0 < Z_q = \int q(x) \,\mathrm{d}x < \infty$. Then

$$
\int p(x) \log \frac{p(x)}{q(x)} \,\mathrm{d}x \ \ge\ Z_p \log \frac{Z_p}{Z_q}.
$$

**Proof.** If $q = 0$ on a set where $p > 0$, the left side is $+\infty$ and there is nothing to prove. Otherwise
$p' = p / Z_p$ and $q' = q / Z_q$ are probability densities, and

$$
\begin{aligned}
D_\mathrm{KL}(p' \,\|\, q')
&= \int p'(x) \log \frac{p'(x)}{q'(x)} \,\mathrm{d}x
= \int \frac{p(x)}{Z_p} \log\Big\{\frac{p(x)}{q(x)} \cdot \frac{Z_q}{Z_p}\Big\} \mathrm{d}x \\
&= \frac{1}{Z_p} \int p(x) \log \frac{p(x)}{q(x)} \,\mathrm{d}x + \log \frac{Z_q}{Z_p}.
\end{aligned}
$$

Since the KL divergence is non-negative, $\frac{1}{Z_p} \int p \log \frac{p}{q} \ge \log \frac{Z_p}{Z_q}$, and multiplying
by $Z_p > 0$ gives the claim. $\square$

### Bounding the KL divergence of the final images

Apply the lemma for each fixed $\mathbf{x}_0$, with $p(\mathbf{x}_{1:T}) = p_\theta(\tau \mid c)$ and $q(\mathbf{x}_{1:T}) = p_\mathrm{pre}(\tau \mid c)$,
so that $Z_p = p_\theta(\mathbf{x}_0 \mid c)$ and $Z_q = p_\mathrm{pre}(\mathbf{x}_0 \mid c)$:

$$
\begin{aligned}
&D_\mathrm{KL}\big(p_\theta(\mathbf{x}_0 \mid c) \,\|\, p_\mathrm{pre}(\mathbf{x}_0 \mid c)\big) \\
&\quad= \int p_\theta(\mathbf{x}_0 \mid c) \log \frac{p_\theta(\mathbf{x}_0 \mid c)}{p_\mathrm{pre}(\mathbf{x}_0 \mid c)} \,\mathrm{d}\mathbf{x}_0 \\
&\quad= \int \Big(\int p_\theta(\tau \mid c) \,\mathrm{d}\mathbf{x}_{1:T}\Big) \log \frac{\int p_\theta(\tau \mid c) \,\mathrm{d}\mathbf{x}_{1:T}}{\int p_\mathrm{pre}(\tau \mid c) \,\mathrm{d}\mathbf{x}_{1:T}} \,\mathrm{d}\mathbf{x}_0 \\
&\quad\le \int \Big(\int p_\theta(\tau \mid c) \log \frac{p_\theta(\tau \mid c)}{p_\mathrm{pre}(\tau \mid c)} \,\mathrm{d}\mathbf{x}_{1:T}\Big) \mathrm{d}\mathbf{x}_0 \\
&\quad= \mathbb{E}_{\tau \sim p_\theta(\cdot \mid c)}\Big[\log \frac{p_\theta(\tau \mid c)}{p_\mathrm{pre}(\tau \mid c)}\Big] \\
&\quad= \mathbb{E}_{\tau \sim p_\theta(\cdot \mid c)}\Big[\sum_{t=1}^{T} \log \frac{p_\theta(\mathbf{x}_{t-1} \mid \mathbf{x}_t, c)}{p_\mathrm{pre}(\mathbf{x}_{t-1} \mid \mathbf{x}_t, c)}\Big] \\
&\quad= \sum_{t=1}^{T} \mathbb{E}_{\mathbf{x}_t \sim p_\theta(\cdot \mid c)}\Big[D_\mathrm{KL}\big(p_\theta(\cdot \mid \mathbf{x}_t, c) \,\|\, p_\mathrm{pre}(\cdot \mid \mathbf{x}_t, c)\big)\Big].
\end{aligned}
$$

The second-to-last equality uses that both models share the prior $p(\mathbf{x}_T) = \mathcal{N}(\mathbf{0}, \mathbf{I})$, which cancels in
the ratio; the last is the tower property, taking the inner expectation over $\mathbf{x}_{t-1}$ given $\mathbf{x}_t$. The bound is a
special case of the data processing inequality, since $\mathbf{x}_0$ is a function of the whole trajectory $\tau$.

### A closed form for each step

Each term is a KL divergence between two Gaussians. When both share the covariance $\sigma_t^2 \mathbf{I}$, it has the closed form

$$
D_\mathrm{KL}\big(p_\theta(\cdot \mid \mathbf{x}_t, c) \,\|\, p_\mathrm{pre}(\cdot \mid \mathbf{x}_t, c)\big) = \frac{\big\|\mu_\theta(\mathbf{x}_t, t, c) - \mu_\mathrm{pre}(\mathbf{x}_t, t, c)\big\|^2}{2\sigma_t^2},
$$

which makes the regulariser cheap to compute along the sampled trajectories. Note the roles of the two reference
weights: $\theta_\mathrm{pre}$ is a fixed anchor throughout training, whereas $\theta_\mathrm{old}$ is the set of weights from the
previous iteration, used to collect the current batch of trajectories.

## The algorithm

Each iteration collects a group of $G$ trajectories per prompt with the current weights, scores the final images,
standardises the rewards within each group, and takes a few clipped policy-gradient steps on the stored denoising
transitions, with a KL penalty to the pre-trained model as the regulariser. Only the LoRA weights are trained. The
steps below describe the code exactly as it was used for the runs on this page, including two quirks discussed
afterwards.

**Inputs.** Pre-trained weights $\theta_\mathrm{pre}$, a reward model $r$ and a prompt distribution $p(c)$. Sampling:
group size $G$, prompts per iteration $P$, denoising steps $T$, guidance scale $w$. Optimisation: iterations $N$, policy
steps $M$, minibatch size $B$, gradient-accumulation passes $K$, learning rate $\eta$. Regularisation: clip range
$\epsilon$, KL weight $\beta$, KL warm-up $N_\mathrm{warm}$.

Initialise $\theta \gets \theta_\mathrm{pre}$. Then, for each iteration $n = 1, \dots, N$:

1. **Snapshot.** Set $\theta_\mathrm{old} \gets \theta$ and sample prompts $c_1, \dots, c_P \sim p(c)$.
2. **Collect trajectories** (no gradients). For each prompt $p$ and each sample $i = 1, \dots, G$, draw
   $\mathbf{x}_T^{p,i} \sim \mathcal{N}(\mathbf{0}, \mathbf{I})$, then for $t = T, \dots, 1$ take a guided step
   $\mathbf{x}_{t-1}^{p,i} \sim \pi_{\theta_\mathrm{old}}(\cdot \mid \mathbf{x}_t^{p,i}, c_p)$ with scale $w$ and store its log-probability
   $\ell_t^{p,i} = \log \pi_{\theta_\mathrm{old}}(\mathbf{x}_{t-1}^{p,i} \mid \mathbf{x}_t^{p,i}, c_p)$. Finally score the image:
   $r_{p,i} = r(\mathbf{x}_0^{p,i}, c_p)$.
3. **Group-relative advantages.** For every $p$ and $i$,
   $\hat{A}_{p,i} = \big(r_{p,i} - \operatorname{mean}_j r_{p,j}\big) / \big(\operatorname{std}_j r_{p,j} + \varepsilon_\mathrm{std}\big)$.
   Store the transitions $(\mathbf{x}_t^{p,i}, \mathbf{x}_{t-1}^{p,i}, t, c_p, \hat{A}_{p,i}, \ell_t^{p,i})$ in a buffer $\mathcal{D}$, ordered by
   step: all $t = T$ rows first, then all $t = T - 1$ rows, and so on. All steps of a trajectory share its advantage.
4. **Policy updates.** For $m = 1, \dots, M$, take rows $(m-1)B + 1, \dots, mB$ of $\mathcal{D}$ as the minibatch $\mathcal{B}$ (read
   in order) and set $g \gets \mathbf{0}$. Then, $K$ times over the same $\mathcal{B}$, compute for each transition
   $$
   \begin{aligned}
   \rho &= \exp\big(\log \pi_\theta(\mathbf{x}_{t-1} \mid \mathbf{x}_t, c) - \ell\big), \\
   L_\mathrm{clip} &= -\min\big(\rho \hat{A},\ \operatorname{clip}(\rho, 1 - \epsilon, 1 + \epsilon)\, \hat{A}\big), \\
   L_\mathrm{KL} &= \tfrac{1}{d}\big\|\boldsymbol{\epsilon}^{w}_{\theta}(\mathbf{x}_t, t, c) - \boldsymbol{\epsilon}^{w}_\mathrm{pre}(\mathbf{x}_t, t, c)\big\|^2,
   \end{aligned}
   $$
   form $L = \operatorname{mean}_\mathcal{B} L_\mathrm{clip} + \beta\, \mathbf{1}[n > N_\mathrm{warm}]\, \operatorname{mean}_\mathcal{B} L_\mathrm{KL}$ and accumulate
   $g \gets g + \nabla_\theta L / K$. Finally update $\theta \gets \operatorname{AdamW}\big(\theta,\ \operatorname{ClipGradNorm}(g),\ \eta\big)$.

Return $\theta$. The term $L_\mathrm{clip}$ is the negative of the PPO objective, so that it can be minimised.

In the code, the hyperparameters are named as follows:

| Symbol | Meaning | Name in the code |
| --- | --- | --- |
| $G$ | samples per prompt | `grpo_samples_per_group` |
| $P$ | prompts per iteration | `g_batch_size` |
| $M$ | policy steps per iteration | `policy_step` |
| $B$ | minibatch size | `policy_batch_size` |
| $K$ | gradient-accumulation passes | `gradient_accumulation_steps` |
| $\epsilon$ | clip range | `ratio_clip` |
| $\beta$ | KL weight | `kl_weight` |
| $N_\mathrm{warm}$ | KL warm-up iterations | `kl_warmup` |

### Two quirks of the code

**Which transitions get trained.** The minibatches are read in order from a buffer sorted by step, and the $K$
accumulation passes reuse the same minibatch. With the settings below, this means only the three noisiest denoising
steps (out of 50) ever receive a gradient, and each update sees $B$ distinct transitions instead of $KB$. Since the
LoRA weights are shared across all timesteps, changing the model at the first steps still changes every step of
sampling, which is presumably why training works anyway.

**How the KL term is computed.** The code penalises the mean squared difference between the guided noise predictions
of the fine-tuned and pre-trained models, with $d$ the dimension of the latent. This is the per-step KL from the
previous section up to a factor that depends only on the timestep. The DDIM mean is affine in the noise prediction,
$\mu_\theta(\mathbf{x}_t, t, c) = a_t \mathbf{x}_t + k_t\, \boldsymbol{\epsilon}^{w}_{\theta}(\mathbf{x}_t, t, c)$, with $a_t$ and $k_t$ fixed by the noise
schedule and shared by both models. So $\mu_\theta - \mu_\mathrm{pre} = k_t\,(\boldsymbol{\epsilon}^{w}_{\theta} - \boldsymbol{\epsilon}^{w}_\mathrm{pre})$, and

$$
\frac{\|\mu_\theta - \mu_\mathrm{pre}\|^2}{2\sigma_t^2} = \frac{k_t^2\, d}{2\sigma_t^2} \cdot \frac{1}{d}\big\|\boldsymbol{\epsilon}^{w}_{\theta} - \boldsymbol{\epsilon}^{w}_\mathrm{pre}\big\|^2 .
$$

In other words, the code drops the time-dependent weight $k_t^2 d / (2\sigma_t^2)$, which acts like a different KL
weight $\beta$ at every timestep.

## Experimental setup

**Model.** The VAE, the text encoder and all of the original UNet weights stay frozen. The only trainable parameters
are rank-4 LoRA adapters (Hu et al., 2022; $\alpha = 4$, no dropout) on the query, key, value and output projections of
the UNet's attention layers. The idea is to adapt the layers where the text meets the image, the cross-attention
layers, where the image features attend to the prompt embedding. Strictly speaking, the target names `to_q`, `to_k`,
`to_v` and `to_out.0` match every attention block in the UNet, so the self-attention layers get adapters too (128 of
the 256 saved LoRA tensors belong to each). In total that is 797,184 trainable parameters. The frozen weights run in
fp16 and the LoRA weights in fp32.

**Sampling.** Trajectories are collected with DDIM using $T = 50$ steps and $\eta = 1$, so every step is a proper Gaussian
policy with a tractable log-likelihood, with classifier-free guidance $w = 7.5$, at $512 \times 512$ resolution (a
$4 \times 64 \times 64$ latent).

**Reward.** The reward is [ImageReward](https://github.com/zai-org/ImageReward) v1.0 (Xu et al., 2023), a BLIP-based model
trained on human preference comparisons, whose scores are standardised to sit roughly around zero. It is a little dated
by 2026 standards, but it is the reward model DPOK used, which keeps the comparison fair.

**Optimisation.** Every iteration uses a single prompt ($P = 1$) and samples a group of $G = 18$ images for it ($G = 16$ for
the rabbit), then takes $M = 5$ policy steps with AdamW (constant learning rate, no weight decay), gradient-norm clipping at
$0.1$, and the PPO clip range $\epsilon = 10^{-4}$ inherited from DPOK. The KL weight is $\beta = 0.001$, switched on only after
$N_\mathrm{warm}$ iterations. The training code is adapted from the
[official DPOK implementation](https://github.com/google-research/google-research/tree/master/dpok); the main change is that
the critic is gone and the advantage comes from the group statistics.

**Prompts.** Since every run fine-tunes on one prompt, I picked prompts that test different skills: colour ("A green
colored rabbit.") and location ("A dog on the moon."), both from the DPOK single-prompt experiments; counting ("One cat and
one dog sitting on the grass.") and viewpoint ("A side view of an owl sitting in a field."), both from the DrawBench prompt
set (Saharia et al., 2022); and text rendering ("A sign that says 'Ronaldo is the greatest'."), my own variant of
DrawBench's "A sign that says …" prompts. Two later runs add a spatial relation ("A cat on the right of a tennis
racket.", from DrawBench's positional prompts) and a second colour test ("A red and blue colored tiger."). Both used the
same settings as the dog on the moon ($G = 18$, $B = 10$, learning rate $5 \times 10^{-5}$, KL from iteration 170). Their full
reward logs are not in the repository, so they appear in the sample grids below but not in the table or the reward plot.

The settings that differ between runs:

| Prompt | Learning rate | $G$ | $B$ | KL from iteration | Iterations | Gradient steps | Images | ImageReward |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Green rabbit | $5 \times 10^{-5}$ | 16 | 8 | 150 | 300 | 1,500 | 4,800 | −0.04 → 1.81 |
| Cat and dog | $10^{-4}$ | 18 | 10 | 300 | 400 | 2,000 | 7,200 | −0.10 → 1.22 |
| Dog on the moon | $5 \times 10^{-5}$ | 18 | 10 | 170 | 322 | ≈1,600 | 5,796 | −0.57 → 1.67 |
| Owl (side view) | $10^{-4}$ | 18 | 10 | 110 | 240 | 1,200 | 4,320 | 0.78 → 1.10 |
| Ronaldo sign | $5 \times 10^{-5}$ | 18 | 10 | 170 | 340 | 1,700 | 6,120 | 0.51 → 1.75 |

Gradient steps are 5 × iterations and images are $G$ × iterations. The last column is the mean training reward over the
first 10 and the last 10 iterations. Shared settings: LoRA rank 4, $M = 5$, gradient accumulation 20, $\epsilon = 10^{-4}$,
$\beta = 0.001$, 50 DDIM steps, $\eta = 1$, $w = 7.5$.

## Results

### Training reward

![Mean ImageReward of the training samples at each iteration, one curve per prompt](/projects/diffusion-grpo/reward-curves.webp)

*Mean ImageReward of the $G$ training samples at each iteration, one curve per prompt (TensorBoard-style smoothing with
weight 0.8; the faint lines are the raw values). One iteration is 5 gradient steps.*

Four of the five prompts climb steeply. The rabbit passes 1.5 after about 70 iterations (350 gradient steps) and settles
around 1.8; the dog on the moon jumps from about −0.5 to 1.3 between iterations 70 and 100; and the sign climbs more slowly
but steadily to about 1.75. The cat-and-dog run rises to about 1.1 and then becomes unstable, which I come back to below.
The owl barely moves.

**How does this compare with DPOK?** DPOK trains each single-prompt model on 20,000 online samples with 5 gradient steps
per sampling step, 10K gradient steps in total. The runs here use 1,200 to 2,000 gradient steps (roughly a fifth to an
eighth of that) and 4,300 to 7,200 images. I hypothesise that removing the critic is what lets GRPO improve this quickly.
This is not a controlled comparison, though: I did not rerun DPOK under the same budget, and several other settings differ
(learning rate, KL weight and minibatch size), so a same-budget DPOK run on the same prompts is the experiment that would
settle it.

### Samples

The reward is only half the story, so here are samples from the saved checkpoints. In each grid, every row is a
checkpoint and every column uses the same random seed.

#### A green colored rabbit (success case)

![Samples for "A green colored rabbit." at iterations 0, 100 and 200](/projects/diffusion-grpo/samples-green-rabbit.webp)

*Learning rate $5 \times 10^{-5}$, KL switched on after iteration 150. This run was saved up to iteration 200.*

The base model mostly draws grey rabbits on green grass: it puts the green in the wrong place, with the occasional
cartoon. After 100 iterations every sample is a photorealistic green rabbit. This run used the more conservative of my
two learning rates, which still turned out to be plenty for GRPO, and its KL penalty started relatively early (iteration
150 of 300), pulling the model back towards the pre-trained one; I think that is a big part of why the samples stay
realistic. The prompt is probably also the easiest of the five. One side effect is that the samples become more alike: the
green grass background is swapped for brown dirt and straw. I hypothesise that a green rabbit on green grass is harder to
see, so the reward prefers a background that contrasts with it.

#### One cat and one dog sitting on the grass (Failure due to aggressive settings)

![Samples for "One cat and one dog sitting on the grass." at saved checkpoints](/projects/diffusion-grpo/samples-cat-and-dog.webp)

*Learning rate $10^{-4}$, KL switched on only after iteration 300.*

The base model often draws two cats and no dog. By iterations 100 and 200 nearly every sample has exactly one cat and one
dog, so the model had already converged to good samples. By iteration 300 it has collapsed into stylised silhouettes with
three or four animals, so the count is broken again. That lines up with the dip in the reward curve between iterations 250
and 350, where the mean reward falls from about 1.15 to 0.84. This run had the higher learning rate and the latest KL
penalty, so for the whole stretch where the samples degraded, nothing was pulling the model back to the pre-trained one.
The reward partly recovers once the KL term kicks in, but no checkpoint was saved after iteration 300, so I cannot say
whether the images recover too. Since the learning rate and the KL timing changed together, I cannot tell which of the two
matters more.

#### A dog on the moon: the dog arrives

![Samples for "A dog on the moon." at saved checkpoints](/projects/diffusion-grpo/samples-dog-on-the-moon.webp)

*Learning rate $5 \times 10^{-5}$, KL switched on after iteration 170.*

This is a hard prompt: dogs on the moon are rare in real photos, so the base model mostly falls back on what it knows, a
human astronaut on the moon, with no dog in sight. After 100 iterations every sample has a dog on the moon. The catch is the
style: the photographs give way to cartoon illustrations, sometimes with several moons or a bit of stray text. I
hypothesise that dogs in space are far more common as drawings than as photos, so drifting towards illustration is the
easiest way for the model to satisfy the prompt. This run used almost the same settings as the rabbit, so the style drift
is more about the prompt than about the hyperparameters.

#### A sign that says "Ronaldo is the greatest" (Reward Hacking)

![Samples for "A sign that says 'Ronaldo is the greatest'." at saved checkpoints](/projects/diffusion-grpo/samples-ronaldo-sign.webp)

*Learning rate $5 \times 10^{-5}$, KL switched on after iteration 170.*

Here the reward goes up for the wrong reason. It climbs from about 0.5 to 1.75, but the text on the sign stays garbled at
every checkpoint. What changes is that a Ronaldo-like face shows up next to the sign in almost every image: instead of
rendering the sign, the model draws Ronaldo holding some sign. (One could argue that Stable Diffusion v1.5 simply disagrees
that Ronaldo is the GOAT and refuses to write it down. Just kidding.) The more likely explanation is that the reward is not
informative enough about the text itself: if ImageReward does not penalise misspelled text much, there is little signal
pushing the model towards the correct spelling, so the model improves what the reward does pick up on, an image that looks
related to "Ronaldo" and "sign". This is a mild form of reward hacking, and a reminder that GRPO can only be as good as its
reward. Stable Diffusion v1.5 is also simply not very good at rendering text, which makes the problem harder.

#### Two harder prompts: position and two colours

The last two prompts ask for things Stable Diffusion v1.5 is known to be bad at. GenEval (Ghosh et al., 2023), which checks
generated images with an object detector, finds that v1.5 places two objects in the requested position only 4% of the time,
and gives two objects their requested colours (colour attribution) only 6% of the time, against 76% for the colour of a
single object. "A cat on the right of a tennis racket." is exactly a position prompt. "A red and blue colored tiger." asks
for two colours on one animal, which is not the same test but a closely related binding problem: the model has to decide
which parts get which colour. So both runs start from a weak base, and fine-tuning does not fully fix either.

#### A cat on the right of a tennis racket

![Samples for "A cat on the right of a tennis racket." at iterations 0, 100, 200 and 300](/projects/diffusion-grpo/samples-cat-tennis.webp)

*Learning rate $5 \times 10^{-5}$, KL switched on after iteration 170.*

At every checkpoint the racket is as often on the cat's left as on its right, so the relation is never learned. By
iteration 300 a second cat has also appeared in most images.


#### A red and blue colored tiger

![Samples for "A red and blue colored tiger." at iterations 0, 100, 200 and 300](/projects/diffusion-grpo/samples-tiger.webp)

*Learning rate $5 \times 10^{-5}$, KL switched on after iteration 170.*

By iteration 200 the fur is deep red with blue around the eyes, a fair reading of the prompt, but the samples converge on
near-identical close-up faces, so the colours arrive at the cost of variety.


### Comparison with SFT and DPOK

To put the samples in context, the figures below place them next to random samples of the supervised fine-tuned (SFT) and
RL fine-tuned (DPOK) models from Appendix E.6 of the DPOK paper (Fan et al., 2023). Two of their prompts, "A green colored
rabbit." and "A dog on the moon.", are exactly mine. Their third, "A cat and a dog.", is less specific than my "One cat and
one dog sitting on the grass.", so that comparison is looser. For GRPO I show the last saved checkpoint of each run, except
for the cat and dog, where I show iteration 200 because the run collapsed by iteration 300. The seeds are different and the
DPOK models were trained for 10K gradient steps, so this is a side-by-side look at sample quality rather than a controlled
comparison.

![SFT, DPOK and Diffusion GRPO samples for "A green colored rabbit."](/projects/diffusion-grpo/compare-green-rabbit.webp)

*"A green colored rabbit.": SFT, DPOK and Diffusion GRPO (iteration 200). SFT and DPOK samples reproduced from Fan et al.
(2023), Appendix E.6.*

**Rabbit.** The SFT samples are mostly stylised: flat cut-outs, line drawings and oversaturated colours, and at least one
is still a grey rabbit in front of a green background, the same failure as the base model. DPOK's rabbits are consistently
green and mostly photographic, on a variety of backgrounds (gravel, wood, a pink carpet, a plain studio backdrop). The GRPO
rabbits are comparable to DPOK's in colour and realism, but less varied: almost all of them sit on dirt or straw.

![SFT and DPOK samples for "A cat and a dog." and Diffusion GRPO samples for "One cat and one dog sitting on the grass."](/projects/diffusion-grpo/compare-cat-and-dog.webp)

*SFT and DPOK on "A cat and a dog." versus Diffusion GRPO (iteration 200) on "One cat and one dog sitting on the grass.".
SFT and DPOK samples reproduced from Fan et al. (2023), Appendix E.6.*

**Cat and dog.** Several SFT samples show two cats and no dog, while most DPOK samples show one cat and one dog in a
photographic style (a couple of the animals are ambiguous). The GRPO samples at iteration 200 are on par with DPOK's, with
exactly one cat and one dog in nearly every image; the ones at iteration 300 are worse than both, which is the
over-optimisation discussed above.

![SFT, DPOK and Diffusion GRPO samples for "A dog on the moon."](/projects/diffusion-grpo/compare-dog-on-the-moon.webp)

*"A dog on the moon.": SFT, DPOK and Diffusion GRPO (iteration 300). SFT and DPOK samples reproduced from Fan et al.
(2023), Appendix E.6.*

**Dog on the moon.** Here the two RL methods fail in opposite directions. Both SFT and DPOK stay photographic: grey lunar surface, real-looking dogs, often small in the frame, and one DPOK sample still looks like a human astronaut. The GRPO
samples always contain a dog, usually as the main subject, but they have lost the photographic style. I hypothesise that
DPOK's stronger KL regularisation ($\beta = 0.01$, ten times mine) and smaller learning rate are what keep its samples close
to the style of the pre-trained model. Either way, on this prompt DPOK preserves the image style better, while GRPO is more
reliable at actually putting the dog on the moon.

### Lessons on hyperparameters

The runs suggest that fine-tuning these models is sensitive to how aggressive the update is. The two runs with the higher
learning rate are the unstable one (cat and dog) and the one that barely improved (owl), while the three runs at
$5 \times 10^{-5}$ all improved steadily. Starting the KL penalty earlier also seems to help keep the samples close to the
original model. The two later runs add a caveat: the cat-and-racket and tiger runs used the conservative learning rate and
still drifted, gaining an extra cat and collapsing to near-identical tiger faces. Both are hard prompts in their own right:
position and binding two colours are among Stable Diffusion v1.5's weakest skills (see above), and the tiger's colours end up
concentrated on its face, which may be part of why the samples converge on close-up portraits. Even so, a gentler update is
not enough on its own, and the strength of the KL penalty probably matters too. With one run per setting this is far from conclusive, but avoiding aggressive updates and
keeping the model anchored to the pre-trained one look like good practice for this kind of fine-tuning.

## Where to go from here

- **Fix the minibatch sampling.** Sample transitions uniformly from the buffer, over all denoising steps, and rerun, to see
  how much of the behaviour above depends on training only the first few steps.
- **A fair DPOK baseline.** Run DPOK on the same prompts with the same learning rate, KL weight and sample budget, and
  compare reward against gradient steps directly.
- **A better reward model.** The sign prompt shows the limits of ImageReward on text. Tuning with the signal from a
  stronger, more recent reward model, or one that actually checks the text such as an OCR-based reward, is the obvious
  next step.
- **More prompts.** Train a single model on many prompts at once and evaluate on held-out prompts, to check that the
  speed-up is not specific to these five.

My notes on [policy gradients](/notes/reinforcement-learning/policy-gradient-methods/),
[TRPO](/notes/reinforcement-learning/trust-region-policy-optimization/),
[PPO](/notes/reinforcement-learning/proximal-policy-optimization-algorithm/),
[DPOK](/notes/reinforcement-learning/dpok-reinforcement-learning-for-tuning-text-to-image-diffusi/) and
[GRPO](/notes/reinforcement-learning/group-relative-policy-optimization/) cover the background in more depth.

## References

- Fan, Y. et al. (2023). [DPOK: Reinforcement Learning for Fine-tuning Text-to-Image Diffusion Models](https://arxiv.org/abs/2305.16381). NeurIPS.
- Ho, J., Jain, A. and Abbeel, P. (2020). [Denoising Diffusion Probabilistic Models](https://arxiv.org/abs/2006.11239). NeurIPS.
- Ho, J. and Salimans, T. (2022). [Classifier-Free Diffusion Guidance](https://arxiv.org/abs/2207.12598).
- Ghosh, D., Hajishirzi, H. and Schmidt, L. (2023). [GenEval: An Object-Focused Framework for Evaluating Text-to-Image Alignment](https://arxiv.org/abs/2310.11513). NeurIPS.
- Hu, E. J. et al. (2022). [LoRA: Low-Rank Adaptation of Large Language Models](https://arxiv.org/abs/2106.09685). ICLR.
- Kakade, S. and Langford, J. (2002). Approximately Optimal Approximate Reinforcement Learning. ICML.
- Saharia, C. et al. (2022). [Photorealistic Text-to-Image Diffusion Models with Deep Language Understanding](https://arxiv.org/abs/2205.11487) (Imagen; introduces DrawBench). NeurIPS.
- Schulman, J. et al. (2015). [Trust Region Policy Optimization](https://arxiv.org/abs/1502.05477). ICML.
- Schulman, J. et al. (2017). [Proximal Policy Optimization Algorithms](https://arxiv.org/abs/1707.06347).
- Shao, Z. et al. (2024). [DeepSeekMath: Pushing the Limits of Mathematical Reasoning in Open Language Models](https://arxiv.org/abs/2402.03300).
- Xu, J. et al. (2023). [ImageReward: Learning and Evaluating Human Preferences for Text-to-Image Generation](https://arxiv.org/abs/2304.05977). NeurIPS.