from rest_framework import serializers
from .models import Category, Product


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = [
            'id',
            'name',
            'slug',
            'description',
            'image_url',
        ]


class ProductSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    final_price = serializers.ReadOnlyField()

    class Meta:
        model = Product
        fields = [
            'id',
            'category',
            'name',
            'slug',
            'sku',
            'description',
            'price',
            'discount_price',
            'final_price',
            'stock',
            'image_url',
            'is_featured',
            'is_active',
            'created_at',
        ]