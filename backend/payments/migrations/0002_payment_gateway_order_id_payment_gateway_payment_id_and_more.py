
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('payments', '0001_initial'),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.AddField(
                    model_name='payment',
                    name='gateway_order_id',
                    field=models.CharField(
                        blank=True,
                        max_length=150,
                        null=True,
                    ),
                ),
                migrations.AddField(
                    model_name='payment',
                    name='gateway_payment_id',
                    field=models.CharField(
                        blank=True,
                        max_length=150,
                        null=True,
                    ),
                ),
                migrations.AddConstraint(
                    model_name='payment',
                    constraint=models.UniqueConstraint(
                        fields=['gateway_order_id'],
                        name='payments_payment_gateway_order_id_uniq',
                    ),
                ),
                migrations.AddConstraint(
                    model_name='payment',
                    constraint=models.UniqueConstraint(
                        fields=['gateway_payment_id'],
                        name='payments_payment_gateway_payment_id_uniq',
                    ),
                ),
            ],
            state_operations=[
                migrations.AddField(
                    model_name='payment',
                    name='gateway_order_id',
                    field=models.CharField(
                        blank=True,
                        max_length=150,
                        null=True,
                        unique=True,
                    ),
                ),
                migrations.AddField(
                    model_name='payment',
                    name='gateway_payment_id',
                    field=models.CharField(
                        blank=True,
                        max_length=150,
                        null=True,
                        unique=True,
                    ),
                ),
            ],
        ),
        migrations.AddField(
            model_name='payment',
            name='gateway_signature',
            field=models.CharField(
                blank=True,
                max_length=255,
                null=True,
            ),
        ),
        migrations.AlterField(
            model_name='payment',
            name='id',
            field=models.BigAutoField(
                auto_created=True,
                primary_key=True,
                serialize=False,
                verbose_name='ID',
            ),
        ),
    ]
