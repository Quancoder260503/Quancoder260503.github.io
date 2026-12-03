---
title: Fast Diffusion Sampling for Stochastic Human Motion Prediction
summary: My honours thesis. A single-stage diffusion model that predicts a diverse set of future human motions in as few as 6 network evaluations per sample, matching the best baseline accuracy on Human3.6M.
date: 2026-11-01
tags: [Thesis, Diffusion models, Human motion prediction, DPM-Solver]
featured: true
repo: https://github.com/Quancoder260503/Human-Pose-Forecasting
notice: The full thesis is not published on this site. Until I have confirmed the university's policy on publishing assessed work, I have chosen to keep it offline in line with academic integrity requirements. The source code is publicly available, and the poster below summarises the method and results.
header: { file: /images/headers/human-pose-forecasting.webp, veil: 0.1, position: top }
---

Honours thesis, School of Computing, Australian National University (2026), supervised by
Prof. Stephen Gould. Thesis title: *Towards Reliable Stochastic Human Motion Prediction by
Improving Probabilistic Diffusion Models*. This page mirrors the
[repository README](https://github.com/Quancoder260503/Human-Pose-Forecasting).

Given a short history of 3D poses, predict a *set* of plausible future motions in a handful of network evaluations.

<figure class="clip"><video data-autoplay muted loop playsinline preload="none" poster="/projects/thesis/pose-forecasting-vita-epfl.webp" src="/projects/thesis/pose-forecasting-vita-epfl.mp4" aria-label="Forecast 3D poses of a pedestrian crossing a street"></video><figcaption>Human pose forecasting in the wild. Illustration from the <a href="https://www.epfl.ch/labs/vita/research/prediction/human-pose-forecasting/">Human Pose Forecasting</a> page of the VITA lab, EPFL (Saadatnejad et al., 2024); not produced by this work.</figcaption></figure>

This repository contains the code for my Honours thesis at the Australian National University. It combines a
Diffusion Transformer denoiser for human motion with fast ODE solvers (DPM-Solver and DPM-Solver++) and
masked completion of the observed frames, so that a full set of diverse, accurate predictions is drawn in as few as
**6 network evaluations per sample**.

---

## Problem

Human motion is not deterministic. A person rising from a chair may walk to the door, turn towards a table or reach
for an object, and each continuation is consistent with what was observed. A useful predictor therefore models a
*distribution* over futures and samples from it (stochastic human motion prediction).

Diffusion models are now the strongest generative models for this task, but they are slow: each sample normally
needs one network evaluation per reverse diffusion step, often 100 or more, and a forecast consists of many samples.
For interactive or safety-critical applications (autonomous driving, human-robot handover, AR/VR) that latency
decides whether the method can be deployed at all.

## Approach

**Representation.** The observed history and the future are treated as one sequence and moved to the frequency
domain with the discrete cosine transform (DCT), keeping only the low-frequency coefficients. Prediction becomes
completion of a masked DCT sequence, following HumanMAC (Chen et al., 2023).

**Denoiser.** A Diffusion Transformer (Peebles & Xie, 2023) operating on DCT coefficients, with two interchangeable
conditioning blocks (adaLN-Zero, or the stylization block of MotionDiffuse), Squeeze-and-Excitation modules that
recalibrate individual frequency bands, and a graph convolutional refinement stage that encodes the skeleton.
The model is trained in a single stage with a single best-of-K noise-prediction loss.

**Sampler.** Sampling is cast as solving the probability flow ODE with DPM-Solver (Lu et al., 2022) or the
data-prediction variant DPM-Solver++ (Lu et al., 2025, called *Guided DPM-Solver* in this work). After every
solver step, the observed frames are re-injected at the current noise level (masking, in the spirit of
RePaint, Lugmayr et al., 2022), so every sample stays consistent with the history. Steps are spaced uniformly in
log-SNR.

![Accuracy (ADE) and realism (FID) against network evaluations per sample on Human3.6M, compared with published baselines](/projects/thesis/cost_accuracy.png)

## Results

### Samples

Human3.6M and AMASS test sequences rendered with `--mode demo_vis --sampling_mode pred`. In each panel, the first column (*context*)
shows the observed motion, the second (*gt*) the recorded future, and the remaining columns four predicted futures for
the same observation; each row is a different observation. Observed frames are drawn in gray, black and red, predicted
frames in purple, black and green.


<figure class="clip"><video data-autoplay muted loop playsinline preload="none" poster="/projects/thesis/samples/h36m_discussion.webp" src="/projects/thesis/samples/h36m_discussion.mp4" aria-label="Human3.6M: Discussion: observed motion, ground truth and four sampled futures"></video><figcaption>Human3.6M: Discussion</figcaption></figure>

<figure class="clip"><video data-autoplay muted loop playsinline preload="none" poster="/projects/thesis/samples/h36m_eating.webp" src="/projects/thesis/samples/h36m_eating.mp4" aria-label="Human3.6M: Eating: observed motion, ground truth and four sampled futures"></video><figcaption>Human3.6M: Eating</figcaption></figure>

<figure class="clip"><video data-autoplay muted loop playsinline preload="none" poster="/projects/thesis/samples/h36m_greeting.webp" src="/projects/thesis/samples/h36m_greeting.mp4" aria-label="Human3.6M: Greeting: observed motion, ground truth and four sampled futures"></video><figcaption>Human3.6M: Greeting</figcaption></figure>

<figure class="clip"><video data-autoplay muted loop playsinline preload="none" poster="/projects/thesis/samples/h36m_phoning.webp" src="/projects/thesis/samples/h36m_phoning.mp4" aria-label="Human3.6M: Phoning: observed motion, ground truth and four sampled futures"></video><figcaption>Human3.6M: Phoning</figcaption></figure>

<figure class="clip"><video data-autoplay muted loop playsinline preload="none" poster="/projects/thesis/samples/h36m_photo.webp" src="/projects/thesis/samples/h36m_photo.mp4" aria-label="Human3.6M: Photo: observed motion, ground truth and four sampled futures"></video><figcaption>Human3.6M: Photo</figcaption></figure>

<figure class="clip"><video data-autoplay muted loop playsinline preload="none" poster="/projects/thesis/samples/amass_dancedb.webp" src="/projects/thesis/samples/amass_dancedb.mp4" aria-label="AMASS: DanceDB: observed motion, ground truth and four sampled futures"></video><figcaption>AMASS: DanceDB</figcaption></figure>


<figure class="clip"><video data-autoplay muted loop playsinline preload="none" poster="/projects/thesis/samples/amass_grab.webp" src="/projects/thesis/samples/amass_grab.mp4" aria-label="AMASS: GRAB: observed motion, ground truth and four sampled futures"></video><figcaption>AMASS: GRAB</figcaption></figure>


Human3.6M, standard protocol (25 observed frames, 100 predicted frames, 50 samples per observation).
NFE counts network evaluations per sample; for this work NFE† counts solver evaluations, and one final denoising
evaluation brings the cost of a sample to NFE† + 1 (for example, 6 at NFE† = 5).

| Method | Stages | NFE | APD | ADE ↓ | FDE ↓ | MMADE ↓ | MMFDE ↓ | CMD ↓ | FID ↓ |
|---|---|---|---|---|---|---|---|---|---|
| HumanMAC | 1 | 100 | 6.301 | 0.369 | 0.480 | 0.509 | 0.545 | – | – |
| BeLFusion | ≥2 | 10 | 7.602 | 0.372 | 0.474 | **0.473** | 0.507 | 5.988 | 0.209 |
| CoMusion | 1 | 10 | 7.632 | **0.350** | 0.458 | 0.494 | **0.506** | 3.202 | 0.102 |
| Ours, adaLN-Zero, Guided DPM-Solver-2 | 1 | 5† | 5.765 | **0.350** | 0.464 | 0.492 | 0.526 | 2.895 | 0.160 |
| Ours, stylization, Guided DPM-Solver-2 | 1 | 5† | 6.763 | 0.358 | 0.457 | 0.485 | 0.508 | 4.033 | 0.113 |
| Ours, stylization, DPM-Solver-1 | 1 | 10† | 7.103 | 0.359 | **0.456** | 0.487 | 0.510 | 3.125 | 0.102 |
| Ours, adaLN-Zero, DPM-Solver-2 | 1 | 20† | 7.148 | 0.368 | 0.477 | 0.504 | 0.537 | **1.693** | **0.092** |

Baseline numbers are as reported in the thesis comparison. The full tables (all solvers and budgets, HumanEva-I
and AMASS, per-action results) are in the thesis.

**Findings**

- **Accuracy saturates within a few steps.** Guided DPM-Solver-2 matches the best ADE among the baselines with
  6 network evaluations per sample, against 10 for CoMusion and 100 for HumanMAC, and with a single training stage.
- **Realism keeps improving with more steps.** Going from 5 to 10 or 20 solver evaluations changes ADE and FDE only
  marginally, but lowers FID and CMD; the lowest FID and CMD overall come at NFE† = 20.
- **Data prediction is more stable at very small budgets.** The noise-prediction DPM-Solver-2 diverges at NFE† = 5,
  while the data-prediction (Guided) variant is already the most accurate solver there.
- **The two backbones trade accuracy against diversity.** adaLN-Zero gives lower ADE; the stylization block gives
  higher APD and lower FDE, MMADE and MMFDE.

Reported results sample from the raw (non-EMA) weights saved under `model` in the checkpoint, which gave slightly
better accuracy than the EMA weights (`ema_model`) in a check on Human3.6M.
Evaluation is not seeded, so re-running it, especially on different hardware or operating systems, can change
the metrics slightly.

---

## Poster
[![Poster: Towards Reliable Stochastic Human Motion Prediction by Improving Probabilistic Diffusion Models](/projects/thesis/poster.png)](/projects/thesis/poster.png)

## Acknowledgements

This work was supervised by Prof. Stephen Gould at the Australian National University.

The code builds on the following open-source projects; many thanks to their authors.

- [HumanMAC](https://github.com/LinghaoChan/HumanMAC) (MIT): data loading, multi-modal evaluation, DCT utilities and
  animation rendering in `data/` and `runner/`, which HumanMAC in turn partly borrows from
  [DLow](https://github.com/Khrylx/DLow) and [GSPS](https://github.com/wei-mao-2019/gsps).
- [DPM-Solver](https://github.com/LuChengTHU/dpm-solver) (MIT): `model/DPMSolver.py` is adapted from
  `dpm_solver_pytorch.py`, extended with masked completion of the observed frames.
- [LearnTrajDep](https://github.com/wei-mao-2019/LearnTrajDep) (MIT): the graph convolution layers in
  `model/GraphConvNet.py`.
- [RNNexp](https://github.com/una-dinosauria/human-motion-prediction): the Human3.6M angle and forward kinematics utilities in
  `data/Dataset3DUtils.py`.

The illustration at the top of this page is taken from the
[Human Pose Forecasting](https://www.epfl.ch/labs/vita/research/prediction/human-pose-forecasting/) page of the
VITA lab at EPFL and remains their property.

## References

The methods compared against or built upon, as cited in the thesis.

<details class="more">
<summary>BibTeX</summary>

```bibtex
@inproceedings{lu2022dpmsolver,
  author    = {Cheng Lu and Yuhao Zhou and Fan Bao and Jianfei Chen and Chongxuan Li and Jun Zhu},
  title     = {{DPM-Solver}: A Fast {ODE} Solver for Diffusion Probabilistic Model Sampling in Around 10 Steps},
  booktitle = {Advances in Neural Information Processing Systems},
  volume    = {35},
  year      = {2022},
  url       = {https://proceedings.neurips.cc/paper_files/paper/2022/hash/260a14acce2a89dad36adc8eefe7c59e-Abstract-Conference.html}
}

@article{lu2022dpmsolverplusplus,
  author  = {Cheng Lu and Yuhao Zhou and Fan Bao and Jianfei Chen and Chongxuan Li and Jun Zhu},
  title   = {{DPM-Solver++}: Fast Solver for Guided Sampling of Diffusion Probabilistic Models},
  journal = {Machine Intelligence Research},
  volume  = {22},
  number  = {4},
  pages   = {730--751},
  year    = {2025},
  doi     = {10.1007/s11633-025-1562-4},
  url     = {https://link.springer.com/article/10.1007/s11633-025-1562-4}
}

@inproceedings{ho2022classifierfree,
  author    = {Jonathan Ho and Tim Salimans},
  title     = {Classifier-Free Diffusion Guidance},
  booktitle = {NeurIPS 2021 Workshop on Deep Generative Models and Downstream Applications},
  year      = {2021},
  url       = {https://openreview.net/forum?id=qw8AKxfYbI}
}

@inproceedings{Lugmayr2022,
  author    = {Lugmayr, Andreas and Danelljan, Martin and Romero, Andres and Yu, Fisher and Timofte, Radu and Van Gool, Luc},
  title     = {{RePaint}: Inpainting Using Denoising Diffusion Probabilistic Models},
  booktitle = {Proceedings of the IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)},
  pages     = {11461--11471},
  year      = {2022}
}

@inproceedings{peebles2023scalable,
  author    = {William Peebles and Saining Xie},
  title     = {Scalable Diffusion Models with Transformers},
  booktitle = {Proceedings of the IEEE/CVF International Conference on Computer Vision (ICCV)},
  pages     = {4195--4205},
  year      = {2023},
  doi       = {10.1109/ICCV51070.2023.00387},
  url       = {https://openaccess.thecvf.com/content/ICCV2023/html/Peebles_Scalable_Diffusion_Models_with_Transformers_ICCV_2023_paper.html}
}

@article{zhang2022motiondiffuse,
  author  = {Mingyuan Zhang and Zhongang Cai and Liang Pan and Fangzhou Hong and Xinying Guo and Lei Yang and Ziwei Liu},
  title   = {{MotionDiffuse}: Text-Driven Human Motion Generation With Diffusion Model},
  journal = {IEEE Transactions on Pattern Analysis and Machine Intelligence},
  volume  = {46},
  number  = {6},
  pages   = {4115--4128},
  year    = {2024},
  url     = {https://arxiv.org/abs/2208.15001}
}

@inproceedings{Mao2019,
  author    = {Mao, Wei and Liu, Miaomiao and Salzmann, Mathieu and Li, Hongdong},
  title     = {Learning Trajectory Dependencies for Human Motion Prediction},
  booktitle = {Proceedings of the IEEE/CVF International Conference on Computer Vision (ICCV)},
  pages     = {9489--9497},
  year      = {2019},
  doi       = {10.1109/ICCV.2019.00958},
  url       = {https://openaccess.thecvf.com/content_ICCV_2019/html/Mao_Learning_Trajectory_Dependencies_for_Human_Motion_Prediction_ICCV_2019_paper.html}
}

@inproceedings{Chen2023,
  author    = {Chen, Ling-Hao and Zhang, Jiawei and Li, Yewen and Pang, Yiren and Xia, Xiaobo and Liu, Tongliang},
  title     = {{HumanMAC}: Masked Motion Completion for Human Motion Prediction},
  booktitle = {Proceedings of the IEEE/CVF International Conference on Computer Vision (ICCV)},
  pages     = {9544--9555},
  year      = {2023},
  doi       = {10.1109/ICCV51070.2023.00878},
  url       = {https://openaccess.thecvf.com/content/ICCV2023/html/Chen_HumanMAC_Masked_Motion_Completion_for_Human_Motion_Prediction_ICCV_2023_paper.html}
}

@inproceedings{Barquero2023,
  author    = {Barquero, German and Escalera, Sergio and Palmero, Cristina},
  title     = {{BeLFusion}: Latent Diffusion for Behavior-Driven Human Motion Prediction},
  booktitle = {Proceedings of the IEEE/CVF International Conference on Computer Vision (ICCV)},
  pages     = {2317--2327},
  year      = {2023},
  doi       = {10.1109/ICCV51070.2023.00220},
  url       = {https://openaccess.thecvf.com/content/ICCV2023/html/Barquero_BeLFusion_Latent_Diffusion_for_Behavior-Driven_Human_Motion_Prediction_ICCV_2023_paper.html}
}

@inproceedings{Sun2024,
  author    = {Sun, Jiarui and Chowdhary, Girish},
  title     = {{CoMusion}: Towards Consistent Stochastic Human Motion Prediction via Motion Diffusion},
  booktitle = {Computer Vision -- ECCV 2024},
  series    = {Lecture Notes in Computer Science},
  volume    = {15121},
  pages     = {18--36},
  publisher = {Springer},
  year      = {2024},
  doi       = {10.1007/978-3-031-73036-8_2},
  url       = {https://www.ecva.net/papers/eccv_2024/papers_ECCV/html/7969_ECCV_2024_paper.php}
}

@inproceedings{Yuan2020,
  author    = {Yuan, Ye and Kitani, Kris},
  title     = {{DLow}: Diversifying Latent Flows for Diverse Human Motion Prediction},
  booktitle = {Computer Vision -- ECCV 2020},
  series    = {Lecture Notes in Computer Science},
  volume    = {12354},
  pages     = {346--364},
  publisher = {Springer},
  year      = {2020},
  doi       = {10.1007/978-3-030-58545-7_20},
  url       = {https://www.ecva.net/papers/eccv_2020/papers_ECCV/html/794_ECCV_2020_paper.php}
}

@inproceedings{Mao2021,
  author    = {Mao, Wei and Liu, Miaomiao and Salzmann, Mathieu},
  title     = {Generating Smooth Pose Sequences for Diverse Human Motion Prediction},
  booktitle = {Proceedings of the IEEE/CVF International Conference on Computer Vision (ICCV)},
  pages     = {13309--13318},
  year      = {2021},
  doi       = {10.1109/ICCV48922.2021.01306},
  url       = {https://openaccess.thecvf.com/content/ICCV2021/html/Mao_Generating_Smooth_Pose_Sequences_for_Diverse_Human_Motion_Prediction_ICCV_2021_paper.html}
}

```
</details>

## License

Apache License 2.0, see [LICENSE](https://github.com/Quancoder260503/Human-Pose-Forecasting/blob/main/LICENSE). Code adapted from other projects remains under its original licence.
