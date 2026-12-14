import { searchKey } from "../lib/helpers";

const productImages = new Map([
  ["pancit canton", "pancit-canton"],
  ["flakes in oil", "tuna-flakes"],
  ["sardines in tomato sauce", "sardines"],
  ["coca-cola original", "cola"],
  ["purified water", "purified-water"],
  ["regular-milled rice", "rice"],
  ["white sugar", "white-sugar"],
  ["pure white soap", "bath-soap"],
  ["maximum cavity protection", "toothpaste"],
  ["laundry powder", "laundry-powder"],
  ["dishwashing liquid", "dishwashing-liquid"],
  ["plain cotton t-shirt", "cotton-shirt"],
  ["usb-c charging cable", "usb-c-cable"],
  ["orange juice drink", "orange-juice"],
  ["oat biscuits", "oat-biscuits"],
  ["demo oat biscuits", "oat-biscuits"],
]);

export function ProductImage({ name, className, eager = false }: {
  name: string;
  className?: string;
  eager?: boolean;
}) {
  const image = productImages.get(searchKey(name)) ?? "fallback";
  return <img
    className={className}
    src={`${import.meta.env.BASE_URL}products/${image}.webp`}
    alt=""
    width={312}
    height={312}
    loading={eager ? "eager" : "lazy"}
    decoding="async"
  />;
}
