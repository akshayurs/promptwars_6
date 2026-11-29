import { act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoot } from "react-dom/client";
import { within } from "@testing-library/react";

import GlobalError from "@/app/global-error";

const mount = (element: React.ReactElement): (() => void) => {
  const root = createRoot(document);
  act(() => {
    root.render(element);
  });
  return () => {
    act(() => {
      root.unmount();
    });
  };
};

describe("global error page", () => {
  it("renders a full document with the digest reference and a retry button", async () => {
    const retry = vi.fn();
    const user = userEvent.setup();
    const unmount = mount(
      <GlobalError error={Object.assign(new Error("boom"), { digest: "g10b4l" })} retry={retry} />,
    );
    const page = within(document.body);

    expect(document.documentElement).toHaveAttribute("lang", "en");
    expect(page.getByRole("heading", { level: 1, name: "Something went wrong" })).toBeVisible();
    expect(page.getByText(/saved plan in this browser is unaffected/u)).toBeVisible();
    expect(page.getByText("g10b4l")).toBeVisible();
    await user.click(page.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
    unmount();
  });

  it("omits the reference without a digest", () => {
    const unmount = mount(<GlobalError error="plain" retry={vi.fn()} />);

    expect(within(document.body).queryByText(/Reference id/u)).not.toBeInTheDocument();
    unmount();
  });
});
