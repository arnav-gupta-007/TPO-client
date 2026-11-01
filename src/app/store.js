import { configureStore } from "@reduxjs/toolkit";
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { notifySessionExpired } from "../services/session.js";

const rawBaseQuery = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_API_BASE_URL || "/api/v1",
  prepareHeaders: (headers) => {
    const token = localStorage.getItem("placement_access_token");
    if (token) headers.set("authorization", `Bearer ${token}`);
    return headers;
  },
});
const baseQuery = async (args, api, extraOptions) => {
  const result = await rawBaseQuery(args, api, extraOptions);
  if (result.error?.status === 401) notifySessionExpired();
  return result;
};

export const placementApi = createApi({
  reducerPath: "placementApi",
  baseQuery,
  tagTypes: ["Dashboard", "Students", "Organizations", "Offers", "Drives"],
  endpoints: (builder) => ({
    dashboard: builder.query({
      query: (params = {}) => ({ url: "/analytics/dashboard", params }),
      providesTags: ["Dashboard"],
    }),
    students: builder.query({
      query: (params = {}) => ({ url: "/students", params }),
      providesTags: ["Students"],
    }),
    organizations: builder.query({
      query: () => "/organizations",
      providesTags: ["Organizations"],
    }),
    offers: builder.query({ query: () => "/offers", providesTags: ["Offers"] }),
    updateOfferStatus: builder.mutation({
      query: ({ id, status }) => ({
        url: `/offers/${id}/status`,
        method: "PATCH",
        body: { status },
      }),
      invalidatesTags: ["Offers", "Dashboard"],
    }),
    drives: builder.query({
      query: () => "/campus-drives",
      providesTags: ["Drives"],
    }),
    createStudent: builder.mutation({
      query: (body) => ({ url: "/students", method: "POST", body }),
      invalidatesTags: ["Students", "Dashboard"],
    }),
    updateStudent: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `/students/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Students", "Dashboard"],
    }),
    archiveStudents: builder.mutation({
      query: (ids) => ({
        url: "/students/archive",
        method: "PATCH",
        body: { ids },
      }),
      invalidatesTags: ["Students", "Dashboard"],
    }),
    deleteStudent: builder.mutation({
      query: (id) => ({ url: `/students/${id}`, method: "DELETE" }),
      invalidatesTags: ["Students", "Dashboard", "Offers", "Organizations", "Drives"],
    }),
    importStudents: builder.mutation({
      query: (rows) => ({
        url: "/students/import",
        method: "POST",
        body: { rows },
      }),
      invalidatesTags: ["Students", "Dashboard"],
    }),
  }),
});

export const {
  useDashboardQuery,
  useStudentsQuery,
  useOrganizationsQuery,
  useOffersQuery,
  useUpdateOfferStatusMutation,
  useDrivesQuery,
  useCreateStudentMutation,
  useUpdateStudentMutation,
  useArchiveStudentsMutation,
  useDeleteStudentMutation,
  useImportStudentsMutation,
} = placementApi;
export const store = configureStore({
  reducer: { [placementApi.reducerPath]: placementApi.reducer },
  middleware: (getDefault) => getDefault().concat(placementApi.middleware),
});
