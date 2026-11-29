import { render, screen } from "@testing-library/react";

import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";

describe("TextField", () => {
  it("labels the input and passes native props through", () => {
    render(<TextField id="name" label="Name" placeholder="Your name" maxLength={10} />);

    const input = screen.getByRole("textbox", { name: "Name" });
    expect(input).toHaveAttribute("placeholder", "Your name");
    expect(input).toHaveAttribute("maxlength", "10");
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).not.toHaveAccessibleDescription();
  });

  it("describes the input by its hint and error and marks it invalid", () => {
    render(<TextField id="name" label="Name" hint="As on your ID" error="Required" />);

    const input = screen.getByRole("textbox", { name: "Name" });
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription("As on your ID Required");
    expect(screen.getByText("Required")).toHaveAttribute("id", "name-error");
  });

  it("describes the input by its hint alone when valid", () => {
    render(<TextField id="name" label="Name" hint="As on your ID" />);

    expect(screen.getByRole("textbox", { name: "Name" })).toHaveAccessibleDescription(
      "As on your ID",
    );
  });
});

describe("TextAreaField", () => {
  it("renders a labelled multi-line field with its error", () => {
    render(<TextAreaField id="notes" label="Notes" error="Too long" />);

    const area = screen.getByRole("textbox", { name: "Notes" });
    expect(area.tagName).toBe("TEXTAREA");
    expect(area).toBeInvalid();
    expect(area).toHaveAccessibleDescription("Too long");
  });

  it("is valid without an error", () => {
    render(<TextAreaField id="notes" label="Notes" hint="Optional" />);

    expect(screen.getByRole("textbox", { name: "Notes" })).toBeValid();
  });
});

describe("SelectField", () => {
  it("lists its options and describes itself by hint and error", () => {
    render(
      <SelectField
        id="size"
        label="Size"
        hint="Pick one"
        error="Pick a size"
        options={[
          { value: "s", label: "Small" },
          { value: "l", label: "Large" },
        ]}
      />,
    );

    const select = screen.getByRole("combobox", { name: "Size" });
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Small",
      "Large",
    ]);
    expect(select).toBeInvalid();
    expect(select).toHaveAccessibleDescription("Pick one Pick a size");
  });

  it("is valid without an error", () => {
    render(<SelectField id="size" label="Size" options={[{ value: "s", label: "Small" }]} />);

    expect(screen.getByRole("combobox", { name: "Size" })).toBeValid();
  });
});
