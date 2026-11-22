import matplotlib.pyplot as plt
import numpy as np
from sklearn.gaussian_process import GaussianProcessRegressor
from sklearn.gaussian_process.kernels import RBF
from sklearn.linear_model import BayesianRidge
from sklearn.preprocessing import PolynomialFeatures

rng = np.random.default_rng(16)
N = 100
X_train = np.sort(rng.uniform(0, 10, N))
y_train = np.sin(np.pi * (X_train - 0.5)) + rng.normal(0, 0.3, N)
X_test = np.linspace(0, 10, 300)
X_train_2d = X_train.reshape(-1, 1)
X_test_2d = X_test.reshape(-1, 1)


def bayesian_ridge(degree):
    """Bayesian linear regression on polynomial features of the given degree."""
    poly = PolynomialFeatures(degree=degree)
    model = BayesianRidge().fit(poly.fit_transform(X_train_2d), y_train)
    return model.predict(poly.transform(X_test_2d), return_std=True)


models = [("Bayesian ridge, raw x (straight line)", *bayesian_ridge(1), "#D85A30"),
          ("Bayesian ridge, degree 5", *bayesian_ridge(5), "#534AB7"),
          ("Bayesian ridge, degree 10", *bayesian_ridge(10), "#BA7517")]

# GP with an RBF kernel: infinitely many basis functions.
gp = GaussianProcessRegressor(kernel=RBF(length_scale=1.0), alpha=0.1, optimizer=None)
gp.fit(X_train_2d, y_train)
models.append(("GP, RBF kernel", *gp.predict(X_test_2d, return_std=True), "#1D9E75"))

fig, axes = plt.subplots(2, 2, figsize=(14, 10))
for ax, (name, mean, std, col) in zip(axes.ravel(), models):
    ax.scatter(X_train, y_train, color="#888780", s=30, zorder=5, label="training data")
    ax.plot(X_test, mean, color=col, linewidth=2, label="posterior mean")
    ax.fill_between(X_test, mean - std, mean + std, alpha=0.25, color=col, label="1 sd")
    ax.fill_between(X_test, mean - 2 * std, mean + 2 * std, alpha=0.1, color=col, label="2 sd")
    ax.set_title(name, fontsize=12)
    ax.set_xlabel("x")
    ax.set_ylabel("y")
    ax.legend(fontsize=8)
    ax.set_xlim(0, 10)

plt.suptitle("Bayesian ridge to GP: more basis functions close the gap", fontsize=13)
plt.tight_layout()
plt.savefig("blr_to_gp.png", dpi=150, bbox_inches="tight")
