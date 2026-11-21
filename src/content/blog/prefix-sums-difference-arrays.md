---
title: 'Sample post: range updates with difference arrays'
date: 2026-11-01
description: A template post showing how math, code and headings look. Replace it with your own solution notes.
tags: [Competitive programming, Arrays]
---

This is a sample post so you can see how writing looks on the site. Copy this file, rename it, and replace the text.

## Problem

You are given an array $a$ of length $n$, initially all zeros, and $q$ operations of the form "add $v$ to every $a_i$ with $l \le i \le r$". Print the final array.

Applying each update directly costs $O(n)$, so $O(nq)$ in total, which is too slow for $n, q \le 2 \cdot 10^5$.

## Idea

Keep a difference array $d$ with $d_i = a_i - a_{i-1}$. A range update only changes two entries:

$$
d_l \mathrel{+}= v, \qquad d_{r+1} \mathrel{-}= v.
$$

At the end, $a_i = \sum_{j \le i} d_j$ recovers the array with a prefix sum. The whole solution is $O(n + q)$.

## Code

```cpp
#include <bits/stdc++.h>
using namespace std;

int main() {
    int n, q;
    cin >> n >> q;
    vector<long long> d(n + 2, 0);
    while (q--) {
        int l, r; long long v;
        cin >> l >> r >> v;
        d[l] += v;
        d[r + 1] -= v;
    }
    long long cur = 0;
    for (int i = 1; i <= n; i++) {
        cur += d[i];
        cout << cur << " \n"[i == n];
    }
}
```

> Tip: inline math uses single dollar signs like `$O(n)$`, and display math uses double dollar signs on their own lines.
