declare module "@paystack/inline-js" {
  export interface PaystackTransactionOptions {
    key: string;
    email: string;
    amount: number;
    reference?: string;
    currency?: string;
    metadata?: Record<string, unknown>;
    onSuccess?: (transaction: { reference: string; [key: string]: unknown }) => void;
    onCancel?: () => void;
  }

  export interface PaystackCallbacks {
    onSuccess?: (transaction: { reference: string; [key: string]: unknown }) => void;
    onCancel?: () => void;
    onError?: (error: unknown) => void;
  }

  export default class PaystackPop {
    constructor();

    /** Opens the popup for a freshly created transaction. */
    newTransaction(options: PaystackTransactionOptions): void;

    /**
     * Resumes an already-initialised transaction using its access code
     * (returned from the backend's Paystack initialise call).
     */
    resumeTransaction(accessCode: string, callbacks?: PaystackCallbacks): void;

    /** Cancels any open popup. */
    cancelTransaction(): void;
  }
}