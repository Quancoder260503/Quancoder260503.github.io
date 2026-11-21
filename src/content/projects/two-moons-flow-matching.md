---
title: Flow matching on toy densities
summary: A small conditional flow matching model trained on 2D datasets, with an interactive demo that shows the learned vector field.
date: 2026-10-20
tags: [Flow matching, PyTorch, Gradio]
repo: https://github.com/your-username/flow-matching-toy
# Paste your Hugging Face Space URL here. It looks like https://<user>-<space>.hf.space
demo: https://your-username-your-space.hf.space
featured: true
---

Write about the project here: what problem it solves, how the model works, what you learned, and a figure or two.

## How it works

The model learns a time-dependent vector field $v_\theta(x, t)$ by regressing onto the conditional target $u_t(x \mid x_1) = x_1 - x_0$ along straight paths $x_t = (1 - t)\,x_0 + t\,x_1$.

## Results

Add plots by putting images in `public/images/` and writing `![caption](/images/your-plot.png)`.
