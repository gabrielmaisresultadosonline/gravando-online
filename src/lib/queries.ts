import { queryOptions } from "@tanstack/react-query";
import { getCourse } from "./student.functions";

export const courseQuery = queryOptions({ queryKey: ["course"], queryFn: () => getCourse() });
