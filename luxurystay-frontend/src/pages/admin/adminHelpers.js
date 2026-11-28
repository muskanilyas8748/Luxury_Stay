import { useState } from "react";
import { getErrorMessage } from "../../api/axiosInstance";
import { useDebounce } from "../../hooks/useDebounce";


export const errorText = (error) => (typeof error === "string" ? error : getErrorMessage(error));

export function useListQuery(initialFilters = {}) {
  const [search, setSearchValue] = useState("");
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search.trim(), 400);

  return {
    page,
    setPage,
    search,
    debouncedSearch,
    filters,
    setSearch: (value) => {
      setSearchValue(value);
      setPage(1);
    },
    setFilter: (key) => (value) => {
      setFilters((previous) => ({ ...previous, [key]: value }));
      setPage(1);
    },
  };
}