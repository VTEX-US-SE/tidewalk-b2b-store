// Order view helpers (OMS returns integer cents).
export const ORDER_STATUS_LABEL: Record<string, string> = {
  "waiting-for-authorization": "Waiting approval",
  "payment-pending": "Payment pending",
  "payment-approved": "Payment approved",
  "ready-for-handling": "Ready for handling",
  handling: "Handling",
  invoiced: "Invoiced",
  canceled: "Canceled",
  cancel: "Canceling",
  "window-to-cancel": "Processing",
};
export const orderStatusLabel = (status: string | null, description?: string | null) =>
  (status && ORDER_STATUS_LABEL[status]) || description || status || "—";

export interface OrderListItem {
  orderId: string;
  creationDate: string;
  clientName: string | null;
  status: string;
  statusDescription: string | null;
  totalValue: number;
  ShippingEstimatedDate: string | null;
  items: { id: string; quantity: number }[] | null;
}

export const ORDER_DETAIL_QUERY = /* GraphQL */ `
  query OrderDetail($orderId: String!) {
    userOrder(orderId: $orderId) {
      orderId creationDate status statusDescription allowCancellation canProcessOrderAuthorization
      clientProfileData { email firstName lastName corporateName }
      totals { id name value }
      items { id productId name refId quantity price sellingPrice imageUrl detailUrl unitMultiplier }
      shippingData { address { receiverName street number complement city state postalCode country }
        logisticsInfo { itemIndex selectedSla shippingEstimate shippingEstimateDate deliveryChannel } }
      paymentData { transactions { payments { paymentSystemName value group } } }
      ruleForAuthorization { orderAuthorizationId dimensionId rule { id name isUserAuthorized isUserNextAuthorizer } }
    }
  }
`;

export interface OrderDetail {
  orderId: string;
  creationDate: string;
  status: string;
  statusDescription: string | null;
  allowCancellation: boolean | null;
  canProcessOrderAuthorization: boolean | null;
  clientProfileData: { email: string | null; firstName: string | null; lastName: string | null; corporateName: string | null } | null;
  totals: { id: string; name: string; value: number }[] | null;
  items: { id: string; productId: string; name: string; refId: string | null; quantity: number; price: number; sellingPrice: number; imageUrl: string | null; detailUrl: string | null; unitMultiplier: number | null }[] | null;
  shippingData: {
    address: { receiverName: string | null; street: string | null; number: string | null; complement: string | null; city: string | null; state: string | null; postalCode: string | null; country: string | null } | null;
    logisticsInfo: { itemIndex: number; selectedSla: string | null; shippingEstimate: string | null; shippingEstimateDate: string | null; deliveryChannel: string | null }[] | null;
  } | null;
  paymentData: { transactions: { payments: { paymentSystemName: string | null; value: number | null; group: string | null }[] | null }[] | null } | null;
  ruleForAuthorization: { orderAuthorizationId: string; dimensionId: string; rule: { id: string; name: string; isUserAuthorized: boolean; isUserNextAuthorizer: boolean } } | null;
}
