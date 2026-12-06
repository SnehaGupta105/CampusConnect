from django.urls import path
from .views import ClassifyComplaintView, InsightsView, SearchView

urlpatterns = [
    path("complaints/classify/", ClassifyComplaintView.as_view(), name="ai-classify-complaint"),
    path("search/", SearchView.as_view(), name="ai-search"),
    path("insights/", InsightsView.as_view(), name="ai-insights"),
]
