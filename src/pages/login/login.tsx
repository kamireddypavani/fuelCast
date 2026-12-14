import React, { useState, useEffect } from 'react';
import { Form, Input, Button, Card, Modal } from 'antd';
import { useNavigate } from 'react-router-dom';
import {
  UserOutlined,
  LockOutlined,
  EyeOutlined,
  EyeInvisibleOutlined,
  DashboardOutlined,
  WhatsAppOutlined,
  CarOutlined,
  SafetyCertificateOutlined,
  ArrowRightOutlined,
} from '@ant-design/icons';
import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { jwtToUserSession, loginAsUser, setUserModules, type UserRole } from '../../redux/slices/authSlice';
import { authService } from '../../services/authService';
import { getAccessToken, getApiErrorMessage } from '../../services/apiClient';
import { showToast } from '../../utils/toast';
import { FuelCastLogo } from '../../components/FuelCastLogo';
import { FuelStationIllustration } from './FuelStationIllustration';
import styles from './login.module.css';

interface LoginFormValues {
  accountIdentifier: string;
  accessKeyToken: string;
}

function resolveLandingRoute(role: UserRole): string {
  if (role === 'ADMIN') return '/admin/dashboard';
  if (role === 'DEALER') return '/dealer/dashboard';
  if (role === 'STAFF') return '/staff/readings';
  return '/distributor/dashboard';
}

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const auth = useAppSelector((state) => state.auth);
  const [form] = Form.useForm<LoginFormValues>();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showPassword, setShowPassword] = useState<boolean>(false);

  // Forgot Password OTP Modal State
  const [forgotOpen, setForgotOpen] = useState<boolean>(false);
  const [otpSent, setOtpSent] = useState<boolean>(false);
  const [forgotLoading, setForgotLoading] = useState<boolean>(false);
  const [forgotForm] = Form.useForm();

  useEffect(() => {
    if (auth.isAuthenticated && auth.user && getAccessToken()) {
      navigate(resolveLandingRoute(auth.user.role), { replace: true });
    }
  }, [auth.isAuthenticated, auth.user, navigate]);

  const onFinish = async (values: LoginFormValues) => {
    setIsLoading(true);
    try {
      const jwt = await authService.login(values.accountIdentifier, values.accessKeyToken);
      const session = jwtToUserSession(jwt);
      dispatch(loginAsUser(session));
      if (!session.modules || session.modules.length === 0) {
        try {
          const mods = await authService.getMyModules();
          dispatch(setUserModules(mods));
        } catch {
          // fallback safely to permissions present on JWT
        }
      }

      showToast.success(`Welcome ${session.name}!`);
      navigate(resolveLandingRoute(session.role));
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Authentication failed. Please check your credentials.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendOtp = async () => {
    const email = forgotForm.getFieldValue('email');
    if (!email) {
      showToast.warning('Please enter your registered email address.');
      return;
    }
    setForgotLoading(true);
    try {
      await authService.sendForgotPasswordOtp(email);
      setOtpSent(true);
      showToast.success('OTP sent to your registered email address.');
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to send OTP'));
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async (values: { otp: string; newPassword: string; confirmPassword: string }) => {
    setForgotLoading(true);
    try {
      await authService.resetPasswordWithOtp(values.otp, values.newPassword, values.confirmPassword);
      showToast.success('Password updated successfully. You can now log in.');
      setForgotOpen(false);
      setOtpSent(false);
      forgotForm.resetFields();
    } catch (err) {
      showToast.error(getApiErrorMessage(err, 'Failed to reset password'));
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className={styles.loginWrapper}>
      {/* Ambient background glows */}
      <div className={styles.background}>
        <div className={styles.bgBlob1} />
        <div className={styles.bgBlob2} />
      </div>

      {/* Main split grid */}
      <div className={styles.loginContent}>
        <div className={styles.loginLeftSection}>
          {/* Logo */}
          <div className={styles.logoContainer}>
            <FuelCastLogo size="md" showTagline={true} textColor="#FFFFFF" />
          </div>

          {/* Headline */}
          <h1 className={styles.mainHeading}>
            Never run dry again.<br />
            <span className={styles.titleAccent}>Refill on time.</span>
          </h1>

          {/* Subheading */}
          <p className={styles.subHeading}>
            FuelCast reads two stock readings a day, learns each pump&apos;s sales pattern
            and warns you days before a tank runs low.
          </p>

          {/* Sleek Value-Prop Bullets */}
          <ul className={styles.bulletList}>
            <li className={styles.bulletItem}>
              <span className={`${styles.bulletIcon} ${styles.iconBlue}`}>
                <DashboardOutlined />
              </span>
              <span className={styles.bulletText}>Days left for every tank, updated every night</span>
            </li>
            <li className={styles.bulletItem}>
              <span className={`${styles.bulletIcon} ${styles.iconGreen}`}>
                <WhatsAppOutlined />
              </span>
              <span className={styles.bulletText}>WhatsApp alerts to station retailers and distributors</span>
            </li>
            <li className={styles.bulletItem}>
              <span className={`${styles.bulletIcon} ${styles.iconCyan}`}>
                <CarOutlined />
              </span>
              <span className={styles.bulletText}>Refill orders created and tracked for you</span>
            </li>
          </ul>

          {/* Fuel Station Telemetry Illustration & Status Chips */}
          <div className={styles.stationContainer}>
            <FuelStationIllustration />
          </div>
        </div>

        {/* ========================================================= */}
        {/* RIGHT COLUMN: ELEVATED SIGN IN CARD                       */}
        {/* ========================================================= */}
        <div className={styles.loginRightSection}>
          <Card className={styles.loginCard} bordered={false}>
            <h2 className={styles.welcomeTitle}>Sign In to FuelCast</h2>
            <p className={styles.welcomeSubtitle}>Enter your credentials to access your assigned portal</p>

            <Form
              form={form}
              layout="vertical"
              onFinish={onFinish}
              requiredMark={false}
              autoComplete="off"
            >
              {/* Email / Username field */}
              <Form.Item
                label={
                  <span className={styles.fieldLabel}>
                    <span className={styles.requiredStar}>*</span> Email / Account ID
                  </span>
                }
                name="accountIdentifier"
                rules={[{ required: true, message: 'Please enter Email / Account ID' }]}
              >
                <Input
                  prefix={<UserOutlined className={styles.inputIcon} />}
                  placeholder="name@fuelcast.in"
                  className={styles.customInput}
                  autoComplete="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                />
              </Form.Item>

              {/* Password field */}
              <Form.Item
                label={
                  <span className={styles.fieldLabel}>
                    <span className={styles.requiredStar}>*</span> Password
                  </span>
                }
                name="accessKeyToken"
                rules={[{ required: true, message: 'Please enter password' }]}
              >
                <Input
                  prefix={<LockOutlined className={styles.inputIcon} />}
                  placeholder="••••••••••"
                  className={`${styles.customInput} ${showPassword ? styles.unmaskedPassword : styles.maskedPassword}`}
                  autoComplete="new-password"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                  suffix={
                    <span
                      onClick={() => setShowPassword(!showPassword)}
                      style={{ cursor: 'pointer', color: '#94a3b8', display: 'flex', alignItems: 'center' }}
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                    </span>
                  }
                />
              </Form.Item>

              {/* Right-aligned Forgot Password Link */}
              <div className={styles.forgotWrapper}>
                <a
                  href="#forgot"
                  className={styles.forgotLink}
                  onClick={(e) => {
                    e.preventDefault();
                    forgotForm.setFieldsValue({
                      email: form.getFieldValue('accountIdentifier'),
                    });
                    setForgotOpen(true);
                  }}
                >
                  Forgot password?
                </a>
              </div>

              {/* Submit Button */}
              <Form.Item style={{ marginBottom: 0 }}>
                <Button
                  type="primary"
                  htmlType="submit"
                  className={styles.loginFormButton}
                  loading={isLoading}
                  block
                >
                  <span>Log In to FuelCast</span>
                  <ArrowRightOutlined style={{ fontSize: 13, marginLeft: 6 }} />
                </Button>
              </Form.Item>
            </Form>

            {/* Security Footer */}
            <div className={styles.securityFooter}>
              <SafetyCertificateOutlined className={styles.securityIcon} />
              <span>Enterprise RBAC Active • 256-bit TLS</span>
            </div>
          </Card>
        </div>
      </div>

      {/* Forgot Password Modal */}
      <Modal
        title="Reset Password via Email OTP"
        open={forgotOpen}
        onCancel={() => {
          setForgotOpen(false);
          setOtpSent(false);
        }}
        footer={null}
        destroyOnClose
      >
        <Form form={forgotForm} layout="vertical" onFinish={handleResetPassword}>
          <Form.Item label="Registered Email" name="email" rules={[{ required: true, type: 'email' }]}>
            <Input placeholder="user@fuelcast.in" disabled={otpSent} />
          </Form.Item>
          {!otpSent ? (
            <Button type="primary" onClick={handleSendOtp} loading={forgotLoading} block>
              Send OTP
            </Button>
          ) : (
            <>
              <Form.Item label="6-Digit OTP" name="otp" rules={[{ required: true }]}>
                <Input placeholder="Enter OTP from email" />
              </Form.Item>
              <Form.Item label="New Password" name="newPassword" rules={[{ required: true, min: 6 }]}>
                <Input.Password placeholder="New password" />
              </Form.Item>
              <Form.Item label="Confirm Password" name="confirmPassword" rules={[{ required: true }]}>
                <Input.Password placeholder="Confirm password" />
              </Form.Item>
              <Button type="primary" htmlType="submit" loading={forgotLoading} block>
                Reset Password
              </Button>
            </>
          )}
        </Form>
      </Modal>
    </div>
  );
};

export default LoginPage;
