import React, { useEffect, useState, useCallback } from 'react';
import { Row, Col, Card, Typography, Radio, Select, Input, Button, Tag, Space, message, Spin } from 'antd';
import { WhatsAppOutlined, SendOutlined, CheckCircleOutlined, GlobalOutlined } from '@ant-design/icons';
import { adminService } from '../../services/adminService';
import { getApiErrorMessage } from '../../services/apiClient';
import type { NotificationTemplateResponse } from '../../types/api';

const { Title, Text } = Typography;
const { TextArea } = Input;
const { Option } = Select;

export const NotificationsHubPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [templatesList, setTemplatesList] = useState<NotificationTemplateResponse[]>([]);
  const [selectedLang, setSelectedLang] = useState<'EN' | 'TE' | 'HI'>('EN');
  const [templateType, setTemplateType] = useState<string>('LOW_STOCK_WARNING');
  const [bodyText, setBodyText] = useState<string>('');
  const [titleText, setTitleText] = useState<string>('FuelCast Stock Warning');

  const applySelection = useCallback(
    (list: NotificationTemplateResponse[], type: string, lang: 'EN' | 'TE' | 'HI') => {
      const matched = list.find(
        (t) => t.templateType === type && (t.language || 'EN').toUpperCase() === lang
      );
      if (matched) {
        setTitleText(matched.title || type);
        setBodyText(matched.messageBody || '');
      } else {
        const fallbackBody =
          type === 'LOW_STOCK_WARNING'
            ? '*FuelCast Stock Warning* for {{stationName}} - {{tankName}} ({{daysLeft}} days left)'
            : '*FuelCast Dispatch Notice* Tanker {{tankerNumber}} en route to {{stationName}}';
        setTitleText(type === 'LOW_STOCK_WARNING' ? 'FuelCast Stock Warning' : 'FuelCast Dispatch Notice');
        setBodyText(fallbackBody);
      }
    },
    []
  );

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const list = await adminService.getNotificationTemplates();
      setTemplatesList(list);
      applySelection(list, templateType, selectedLang);
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to load notification templates'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applySelection]);

  useEffect(() => {
    void Promise.resolve().then(() => loadTemplates());
  }, [loadTemplates]);

  const handleSaveTemplate = async () => {
    if (!bodyText.trim()) {
      message.warning('Message body cannot be empty.');
      return;
    }
    setSaving(true);
    try {
      await adminService.upsertNotificationTemplate({
        templateType,
        language: selectedLang,
        title: titleText,
        messageBody: bodyText,
        isActive: true,
      });
      message.success('WhatsApp notification template saved!');
      await loadTemplates();
    } catch (err) {
      message.error(getApiErrorMessage(err, 'Failed to save template'));
    } finally {
      setSaving(false);
    }
  };

  if (loading && templatesList.length === 0) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 320 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ paddingBottom: 40, maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0, color: 'var(--text-primary)' }}>
            WhatsApp &amp; SMS Notifications Hub
          </Title>
          <Text style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            Multi-lingual WhatsApp template manager ({templatesList.length} templates saved).
          </Text>
        </div>
        <Tag color="purple" style={{ padding: '4px 12px', fontSize: 13, borderRadius: 16 }}>
          Gateway Active
        </Tag>
      </div>

      <Row gutter={[20, 20]}>
        <Col xs={24} lg={14}>
          <Card
            title={<Space><WhatsAppOutlined style={{ color: '#25D366' }} /><span style={{ fontWeight: 600 }}>Interactive Template Studio</span></Space>}
            style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12 }}
          >
            <div style={{ marginBottom: 16 }}>
              <Text strong style={{ display: 'block', marginBottom: 6 }}>Alert Template Type:</Text>
              <Select
                value={templateType}
                onChange={(val) => {
                  setTemplateType(val);
                  applySelection(templatesList, val, selectedLang);
                }}
                style={{ width: '100%' }}
              >
                <Option value="LOW_STOCK_WARNING">Critical Low Stock Warning &amp; 1-Click Refill</Option>
                <Option value="ORDER_DISPATCHED">Tanker Dispatched &amp; Live GPS Tracking</Option>
              </Select>
            </div>

            <div style={{ marginBottom: 16 }}>
              <Text strong style={{ display: 'block', marginBottom: 6 }}>Language:</Text>
              <Radio.Group
                value={selectedLang}
                onChange={(e) => {
                  const lang = e.target.value as 'EN' | 'TE' | 'HI';
                  setSelectedLang(lang);
                  applySelection(templatesList, templateType, lang);
                }}
                buttonStyle="solid"
              >
                <Radio.Button value="EN">English (Default)</Radio.Button>
                <Radio.Button value="TE">తెలుగు (Telugu)</Radio.Button>
                <Radio.Button value="HI">हिन्दी (Hindi)</Radio.Button>
              </Radio.Group>
            </div>

            <div style={{ marginBottom: 16 }}>
              <Text strong style={{ display: 'block', marginBottom: 6 }}>Template Title:</Text>
              <Input value={titleText} onChange={(e) => setTitleText(e.target.value)} />
            </div>

            <div style={{ marginBottom: 20 }}>
              <Text strong style={{ display: 'block', marginBottom: 6 }}>Message Template Body:</Text>
              <TextArea
                rows={8}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                style={{ fontFamily: 'monospace', fontSize: 13, background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Button icon={<SendOutlined />} onClick={() => message.success('Test preview sent.')}>
                Send Test WhatsApp
              </Button>
              <Button type="primary" loading={saving} onClick={handleSaveTemplate}>
                Save &amp; Publish Template
              </Button>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card
            title={<Space><GlobalOutlined style={{ color: '#2563EB' }} /><span style={{ fontWeight: 600 }}>Live WhatsApp Phone Preview</span></Space>}
            style={{ background: 'var(--panel-bg)', borderColor: 'var(--border-color)', borderRadius: 12 }}
          >
            <div style={{ width: 290, margin: '0 auto', borderRadius: 24, border: '6px solid #1e293b', background: '#0B141B', overflow: 'hidden' }}>
              <div style={{ background: '#1F2C34', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#2563EB', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 13 }}>
                  FC
                </div>
                <div>
                  <div style={{ color: '#E9EDEF', fontSize: 13, fontWeight: 600 }}>
                    FuelCast AI <CheckCircleOutlined style={{ color: '#00A884', fontSize: 12 }} />
                  </div>
                  <div style={{ color: '#8696A0', fontSize: 10 }}>Official Verified Business</div>
                </div>
              </div>
              <div style={{ padding: 12, minHeight: 280, background: '#0B141B' }}>
                <div style={{ background: '#005C4B', borderRadius: '8px 8px 8px 0px', padding: '8px 10px', color: '#E9EDEF', fontSize: 11, lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>
                  {bodyText}
                </div>
              </div>
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default NotificationsHubPage;
