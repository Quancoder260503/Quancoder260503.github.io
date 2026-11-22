import math

import numpy as np
from sklearn.gaussian_process import GaussianProcessRegressor
from sklearn.gaussian_process.kernels import RBF, PairwiseKernel
from sklearn.gaussian_process.kernels import ConstantKernel as C

# PairwiseKernel: hyperparameters are fixed.
#   linear        : k(x, x') = x @ x'
#   polynomial    : k(x, x') = (gamma * x @ x' + c) ** d
#   rbf           : k(x, x') = exp(-gamma * ||x - x'||_2 ** 2)
#   laplacian     : k(x, x') = exp(-gamma * ||x - x'||_1)
#   sigmoid       : k(x, x') = tanh(gamma * x @ x' + c)
#   cosine        : k(x, x') = (x @ x') / (||x|| * ||x'||)
#   chi2          : k(x, x') = exp(-gamma * sum((x - x') ** 2 / (x + x')))
#   additive_chi2 : k(x, x') = -sum((x - x') ** 2 / (x + x'))
# RBF: k(x, x') = exp(-||x - x'||^2 / (2 * length_scale^2)); its length scale
# is learned by maximising the log marginal likelihood in gp.fit().
# See help(PairwiseKernel) for the full list of metrics.

# ---------------------------------------------------------------
# 1. Fixed kernel: posterior predictive at one test point
# ---------------------------------------------------------------
kernel = PairwiseKernel(metric="rbf", gamma=0.5)
X_train = np.array([0.0, 1.5]).reshape(-1, 1)
y_train = np.array([0.7, -1.2])
X_test = np.array([0.5]).reshape(-1, 1)

# alpha is the noise variance sigma^2; optimizer=None keeps gamma fixed.
gp = GaussianProcessRegressor(kernel=kernel, alpha=0.1, optimizer=None)
gp.fit(X_train, y_train)
f_mean, f_std = gp.predict(X_test, return_std=True)

print("log marginal likelihood:", gp.log_marginal_likelihood_value_)
# This is the variance of the noise-free f(x*); add sigma^2 for y*.
print("var[f(x*)]:", f_std ** 2)
print("var[y*]   :", f_std ** 2 + 0.1)

# ---------------------------------------------------------------
# 2. Learning hyperparameters by type-II maximum likelihood
# ---------------------------------------------------------------
X_train = np.array([2.0, 3.0, 3.0]).reshape(-1, 1)
y_train = np.array([3.0, 4.0, 4.0])

# theta * exp(-(x - x')^2) = C(theta) * RBF(length_scale=sqrt(0.5))
kernel = C(constant_value=1.0) * RBF(
    length_scale=math.sqrt(0.5),
    length_scale_bounds=(1e-3, 1e5),  # use "fixed" to freeze the length scale
)
gp = GaussianProcessRegressor(kernel=kernel, alpha=1.0, n_restarts_optimizer=10)
gp.fit(X_train, y_train)

print("theta*        :", round(gp.kernel_.k1.constant_value, 2))
print("length scale* :", round(gp.kernel_.k2.length_scale, 2))
