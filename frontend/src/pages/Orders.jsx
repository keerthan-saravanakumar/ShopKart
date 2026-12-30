import { Link } from "react-router-dom";
import { useResource } from "../services/api";
import { Empty, LoadState, Icon, Photo, money } from "../components/UI";

export function Status({ order }) {
  const labels = {
    PENDING_PAYMENT: "Payment pending",
    REVIEW: "Stock review",
    PLACED: "Order placed",
    CONFIRMED: "Confirmed",
    SHIPPED: "Shipped",
    DELIVERED: "Delivered",
  };
  return (
    <strong
      className={order.paymentStatus === "PAID" && order.status !== "REVIEW" ? "positive" : "attention"}
    >
      {order.paymentStatus === "FAILED" ? "Payment failed" : labels[order.status] || order.status}
    </strong>
  );
}
export const date = (value) =>
  new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

export default function Orders() {
  const result = useResource("/orders");
  const orders = result.data?.orders;
  return (
    <div className="wrap page compact">
      <h1>My orders</h1>
      {!orders ? (
        <LoadState resource={result} />
      ) : !orders.length ? (
        <Empty title="No orders yet">Your orders and payment updates will appear here.</Empty>
      ) : (
        <div className="panel">
          {orders.map((order) => (
            <Link className="order" to={"/orders/" + order._id} key={order._id}>
              <div className="photo">
                <Photo product={order.items[0]} />
              </div>
              <div>
                <Status order={order} />
                <h2>
                  {order.items[0].name}
                  {order.items.length > 1 ? " + " + (order.items.length - 1) + " more" : ""}
                </h2>
                <small>
                  {date(order.createdAt)} · #{order._id.slice(-8).toUpperCase()}
                </small>
              </div>
              <strong>{money(order.totalAmount)}</strong>
              <Icon>chevron_right</Icon>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
