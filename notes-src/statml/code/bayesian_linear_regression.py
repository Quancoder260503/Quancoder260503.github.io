import numpy as np


def bayesian_linear_regression(m_0, S_0, X_train, y_train, inv_beta):
    """Posterior N(w | m_N, S_N) for the prior N(w | m_0, S_0) and noise precision beta.

    X_train : array of shape (N, d), N training points with d features
    y_train : array of shape (N,)
    """
    beta = 1.0 / inv_beta
    S_0_inv = np.linalg.inv(S_0)
    S_N = np.linalg.inv(S_0_inv + beta * X_train.T @ X_train)
    m_N = S_N @ (beta * X_train.T @ y_train + S_0_inv @ m_0)
    return m_N, S_N


X_train = np.array([[0.97, 1.0]])
y_train = np.array([1.0])
X_test = np.array([[1.0, 1.0]])
beta = 1.0
m_0 = np.zeros(2)
S_0 = np.eye(2)

m_N, S_N = bayesian_linear_regression(m_0, S_0, X_train, y_train, 1.0 / beta)
print("predictive mean   :", X_test @ m_N)
print("predictive var    :", 1.0 / beta + np.einsum("ij,jk,ik->i", X_test, S_N, X_test))
