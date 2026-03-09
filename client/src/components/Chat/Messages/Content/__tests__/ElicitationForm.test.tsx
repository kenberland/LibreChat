import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import { dataService } from 'librechat-data-provider';
import ElicitationForm from '../ElicitationForm';

jest.mock('~/hooks', () => ({
  useLocalize: () => (key: string) => {
    const translations: Record<string, string> = {
      com_ui_select: 'Select...',
      com_ui_elicitation_submit: 'Submit',
      com_ui_elicitation_decline: 'Decline',
      com_ui_elicitation_cancel: 'Cancel',
      com_ui_elicitation_completed: 'Form submitted',
      com_ui_elicitation_declined: 'Declined',
      com_ui_elicitation_cancelled: 'Cancelled',
    };
    return translations[key] || key;
  },
}));

jest.mock('librechat-data-provider', () => ({
  dataService: {
    respondToElicitation: jest.fn().mockResolvedValue({ ok: true }),
  },
}));

const baseSchema = {
  type: 'object' as const,
  properties: {
    name: {
      type: 'string' as const,
      title: 'Your Name',
      description: 'Enter your name',
    },
  },
  required: ['name'],
};

const renderForm = (overrides = {}) =>
  render(
    <RecoilRoot>
      <ElicitationForm
        flowId="test-flow-1"
        message="Please provide your info"
        requestedSchema={baseSchema}
        {...overrides}
      />
    </RecoilRoot>,
  );

describe('ElicitationForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the message and fields', () => {
    renderForm();
    expect(screen.getByText('Please provide your info')).toBeInTheDocument();
    expect(screen.getByLabelText(/Your Name/)).toBeInTheDocument();
    expect(screen.getByText('Submit')).toBeInTheDocument();
    expect(screen.getByText('Decline')).toBeInTheDocument();
  });

  it('shows completed status when action is accept', () => {
    renderForm({ action: 'accept' });
    expect(screen.getByText('Form submitted')).toBeInTheDocument();
    expect(screen.queryByText('Submit')).not.toBeInTheDocument();
  });

  it('shows declined status when action is decline', () => {
    renderForm({ action: 'decline' });
    expect(screen.getByText('Declined')).toBeInTheDocument();
  });

  it('validates required fields before submit', async () => {
    renderForm();
    fireEvent.click(screen.getByText('Submit'));
    expect(await screen.findByText('Your Name is required')).toBeInTheDocument();
    expect(dataService.respondToElicitation).not.toHaveBeenCalled();
  });

  it('submits with accept action and field values', async () => {
    renderForm();
    fireEvent.change(screen.getByLabelText(/Your Name/), { target: { value: 'Alice' } });
    fireEvent.click(screen.getByText('Submit'));

    await waitFor(() => {
      expect(dataService.respondToElicitation).toHaveBeenCalledWith('test-flow-1', {
        action: 'accept',
        content: { name: 'Alice' },
      });
    });
  });

  it('submits with decline action without content', async () => {
    renderForm();
    fireEvent.click(screen.getByText('Decline'));

    await waitFor(() => {
      expect(dataService.respondToElicitation).toHaveBeenCalledWith('test-flow-1', {
        action: 'decline',
        content: undefined,
      });
    });
  });

  it('renders enum fields as select dropdowns', () => {
    const schema = {
      type: 'object' as const,
      properties: {
        fruit: {
          type: 'string' as const,
          title: 'Favorite Fruit',
          enum: ['Apple', 'Banana', 'Mango'],
        },
      },
    };
    renderForm({ requestedSchema: schema });
    expect(screen.getByLabelText('Favorite Fruit')).toBeInTheDocument();
    expect(screen.getByText('Apple')).toBeInTheDocument();
    expect(screen.getByText('Banana')).toBeInTheDocument();
  });

  it('renders boolean fields as checkboxes', () => {
    const schema = {
      type: 'object' as const,
      properties: {
        agree: {
          type: 'boolean' as const,
          title: 'I agree',
        },
      },
    };
    renderForm({ requestedSchema: schema });
    const checkbox = screen.getByLabelText('I agree');
    expect(checkbox).toBeInTheDocument();
    expect(checkbox).toHaveAttribute('type', 'checkbox');
  });

  it('renders number fields with min/max', () => {
    const schema = {
      type: 'object' as const,
      properties: {
        age: {
          type: 'integer' as const,
          title: 'Age',
          minimum: 0,
          maximum: 150,
        },
      },
    };
    renderForm({ requestedSchema: schema });
    const input = screen.getByLabelText('Age');
    expect(input).toHaveAttribute('type', 'number');
    expect(input).toHaveAttribute('min', '0');
    expect(input).toHaveAttribute('max', '150');
  });
});
