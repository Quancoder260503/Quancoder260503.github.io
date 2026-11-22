import matplotlib.pyplot as plt
import numpy as np
from sklearn.datasets import make_moons
from sklearn.gaussian_process import GaussianProcessClassifier
from sklearn.gaussian_process.kernels import RBF
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score
from sklearn.model_selection import train_test_split

X, y = make_moons(n_samples=500, noise=0.3, random_state=16)
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=16)

logreg = LogisticRegression(random_state=16, max_iter=200)
gpc = GaussianProcessClassifier(kernel=1.0 * RBF(1.0), random_state=16)
logreg.fit(X_train, y_train)
gpc.fit(X_train, y_train)

x_min, x_max = X_train[:, 0].min() - 1, X_train[:, 0].max() + 1
y_min, y_max = X_train[:, 1].min() - 1, X_train[:, 1].max() + 1
xx, yy = np.meshgrid(np.linspace(x_min, x_max, 300), np.linspace(y_min, y_max, 300))
grid = np.c_[xx.ravel(), yy.ravel()]

Z_lr = logreg.predict(grid).reshape(xx.shape)
Z_gpc = gpc.predict(grid).reshape(xx.shape)

colors = ["#378ADD", "#D85A30"]
light_colors = ["#B5D4F4", "#F5C4B3"]
names = ["class 0", "class 1"]

acc_lr = accuracy_score(y_test, logreg.predict(X_test))
acc_gpc = accuracy_score(y_test, gpc.predict(X_test))

fig, axes = plt.subplots(1, 2, figsize=(14, 6))
fig.suptitle("Logistic regression vs Gaussian process classifier (make_moons)", fontsize=14)


def plot_boundary(ax, Z, title, acc):
    ax.contourf(xx, yy, Z, alpha=0.25, colors=light_colors)
    ax.contour(xx, yy, Z, colors=["#888780"], linewidths=0.8, linestyles="--")
    for i, (name, col) in enumerate(zip(names, colors)):
        mask = y_train == i
        ax.scatter(X_train[mask, 0], X_train[mask, 1], color=col, label=name,
                   edgecolors="white", linewidths=0.5, s=60)
        mask_t = y_test == i
        ax.scatter(X_test[mask_t, 0], X_test[mask_t, 1], color=col, marker="*",
                   s=160, edgecolors="black", linewidths=0.5)
    ax.set_title(f"{title} | test acc: {acc:.2f}", fontsize=12)
    ax.set_xlabel("$x_1$")
    ax.set_ylabel("$x_2$")
    ax.legend(fontsize=9)
    ax.text(0.02, 0.02, "stars = test points", transform=ax.transAxes, fontsize=8, color="gray")


plot_boundary(axes[0], Z_lr, "Logistic regression", acc_lr)
plot_boundary(axes[1], Z_gpc, "Gaussian process classifier", acc_gpc)
plt.tight_layout()
plt.savefig("lr_vs_gpc.png", dpi=150, bbox_inches="tight")

print(f"Logistic regression accuracy : {acc_lr:.3f}")
print(f"Gaussian process accuracy    : {acc_gpc:.3f}")
