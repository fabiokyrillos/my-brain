import { Explained } from "./explained";

/** Beside a figure that is compared with nothing: one muted chip, and under the figure, when it is pressed, why. In a line that wraps. */
export const Uncompared = ({ why }: { why: string }) => <Explained why={why}>sem comparação</Explained>;
